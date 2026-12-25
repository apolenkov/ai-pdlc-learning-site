import { execFile } from "node:child_process";
import { access, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import type { PlanningProvenance } from "./planning-provenance.js";
import { provenancePath, requireInheritedFile } from "./planning-provenance.js";

const TRACEABILITY_COLUMN_COUNT = 7;
const changesArchiveRoot = "openspec/changes/archive";
const archivedChangeDir = /^\d{4}-\d{2}-\d{2}-.+$/u;

type TraceabilityRow = Readonly<{
  requirement: string;
  source: string;
  owner: string;
  state: string;
  task: string;
}>;

function plainCell(value: string): string {
  return value.trim().replace(/^`|`$/gu, "");
}

function traceabilityRows(content: string): TraceabilityRow[] {
  return content.split("\n").flatMap((rawLine) => {
    const line = rawLine.replace(/\r$/u, "");
    if (!line.startsWith("|") || !line.endsWith("|")) return [];
    const cells = line.slice(1, -1).split("|").map(plainCell);
    const [requirement = "", source = "", owner = "", state = "", task = ""] = cells;
    if (
      cells.length < TRACEABILITY_COLUMN_COUNT ||
      requirement === "Требование / сценарий" ||
      /^-+$/u.test(requirement)
    ) {
      return [];
    }
    return [{ requirement, source, owner, state, task }];
  });
}

function requirementNames(spec: string, path: string): string[] {
  const names = [...spec.matchAll(/^### Requirement:\s+(.+?)\s*$/gmu)].map((match) =>
    (match[1] ?? "").trim(),
  );
  if (new Set(names).size !== names.length) {
    throw new Error(`${path}: duplicate Requirement heading`);
  }
  return names;
}

type RowCheck = Readonly<{
  rows: readonly TraceabilityRow[];
  requirement: string;
  specPath: string;
  owner: string;
  activeChange: string | undefined;
  provenance: PlanningProvenance;
}>;

function findRequirementRow(check: RowCheck): TraceabilityRow {
  const row = check.rows.find(
    (candidate) =>
      candidate.requirement === check.requirement && candidate.owner === check.specPath,
  );
  if (!row) {
    throw new Error(
      `docs/course/requirements-traceability.md: missing inherited requirement row for ${check.owner}: ${check.requirement}`,
    );
  }
  return row;
}

function assertRowSource(row: TraceabilityRow, check: RowCheck): void {
  if (
    !row.source.includes(check.provenance.source.repository) ||
    !row.source.includes(check.provenance.source.commit) ||
    !row.source.includes(check.specPath)
  ) {
    throw new Error(
      `docs/course/requirements-traceability.md: inherited row has wrong source for ${check.owner}: ${check.requirement}`,
    );
  }
}

function assertRowPending(row: TraceabilityRow, check: RowCheck): void {
  if (!check.activeChange) return;
  if (row.state !== "pending implementation") {
    throw new Error(
      `docs/course/requirements-traceability.md: inherited row status changed for ${check.activeChange}: ${check.requirement}`,
    );
  }
  if (!row.task.includes(`${check.activeChange}/tasks.md`)) {
    throw new Error(
      `docs/course/requirements-traceability.md: inherited row has no pending task mapping for ${check.activeChange}: ${check.requirement}`,
    );
  }
}

function assertRequirementRow(check: RowCheck): void {
  const row = findRequirementRow(check);
  assertRowSource(row, check);
  assertRowPending(row, check);
}

function isInheritedSpecPath(path: string, provenance: PlanningProvenance): boolean {
  if (!path.endsWith("/spec.md")) return false;
  return (
    path.startsWith(`${provenance.imports.mainSpecsRoot}/`) ||
    provenance.imports.activeChanges.some((change) =>
      path.startsWith(`openspec/changes/${change}/specs/`),
    )
  );
}

type SpecTraceabilityContext = Readonly<{
  projectRoot: string;
  specPath: string;
  rows: readonly TraceabilityRow[];
  provenance: PlanningProvenance;
}>;

// A Git hook exports GIT_DIR, GIT_INDEX_FILE and friends; reading history with them inherited
// would inspect the repository that launched the check instead of `projectRoot`.
const localGitEnvironment: NodeJS.ProcessEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

function runGit(projectRoot: string, args: readonly string[]): Promise<string | undefined> {
  return new Promise((done) => {
    execFile("git", ["-C", projectRoot, ...args], { env: localGitEnvironment }, (error, stdout) => {
      done(error === null ? stdout : undefined);
    });
  });
}

async function provenanceManifestOnDisk(projectRoot: string): Promise<boolean> {
  return access(resolve(projectRoot, provenancePath)).then(
    () => true,
    () => false,
  );
}

/**
 * Archive folders the repository already had when the import recorded
 * `docs/course/planning-provenance.json`: template archives such as
 * `2026-12-06-enforce-spec-centric-meta-contract` predate the import, so the requirements they
 * merged into the main spec are the imported ones and keep their own main-spec rows.
 * Without Git history the set stays empty and every date-prefixed archive is still considered.
 * A manifest that exists in the tree but is not committed yet is the import itself waiting to
 * be committed: then every archive already in HEAD predates it and counts as pre-import.
 */
async function preImportArchiveEntries(projectRoot: string): Promise<ReadonlySet<string>> {
  const revList = await runGit(projectRoot, ["rev-list", "HEAD", "--", provenancePath]);
  const touched = (revList ?? "").split("\n").filter((line) => line !== "");
  const importSha = touched[touched.length - 1]?.trim() ?? "";
  if (importSha === "" && !(await provenanceManifestOnDisk(projectRoot))) return new Set();
  const listing = await runGit(projectRoot, [
    "ls-tree",
    "--name-only",
    importSha === "" ? "HEAD" : importSha,
    "--",
    `${changesArchiveRoot}/`,
  ]);
  if (listing === undefined) return new Set();
  return new Set(
    listing
      .split("\n")
      .filter((line) => line !== "")
      .map((line) => line.slice(changesArchiveRoot.length + 1).replace(/\/$/u, "")),
  );
}

/**
 * Requirements that already archived Changes brought into this main spec, read from the
 * archive folders themselves: they also cover the learner's own Change, which the import
 * manifest never lists, because `openspec archive` merges such a delta into the main spec.
 * Archives that were already in the template before the import are not such Changes.
 */
async function archivedRequirementNames(
  projectRoot: string,
  mainSpecPath: string,
  provenance: PlanningProvenance,
): Promise<ReadonlySet<string>> {
  const mainSpecsPrefix = `${provenance.imports.mainSpecsRoot}/`;
  if (!mainSpecPath.startsWith(mainSpecsPrefix)) return new Set();
  const rest = mainSpecPath.slice(mainSpecsPrefix.length);
  const entries = await readdir(resolve(projectRoot, changesArchiveRoot)).catch((): string[] => []);
  const preImportEntries = await preImportArchiveEntries(projectRoot);
  const archivedNames = await entries.reduce<Promise<string[]>>(
    async (previous, entry) => {
      const names = await previous;
      if (!archivedChangeDir.test(entry) || preImportEntries.has(entry)) return names;
      const path = `${changesArchiveRoot}/${entry}/specs/${rest}`;
      const spec = await readFile(resolve(projectRoot, path), "utf8").catch(() => undefined);
      return spec === undefined ? names : [...names, ...requirementNames(spec, path)];
    },
    Promise.resolve([] as string[]),
  );
  return new Set(archivedNames);
}

async function assertSpecTraceability(context: SpecTraceabilityContext): Promise<void> {
  const { projectRoot, specPath, rows, provenance } = context;
  const activeChange = provenance.imports.activeChanges.find((change) =>
    specPath.startsWith(`openspec/changes/${change}/specs/`),
  );
  const owner = activeChange ?? "main specs";
  const spec = await requireInheritedFile(projectRoot, specPath, provenance.imports.activeChanges);
  const archivedRequirements =
    activeChange === undefined
      ? await archivedRequirementNames(projectRoot, specPath, provenance)
      : new Set<string>();
  requirementNames(spec, specPath).forEach((requirement) => {
    // After `openspec archive` the main spec also holds the requirements of an archived
    // Change; that Change owns their rows, so the main-spec owner must not repeat them.
    // A requirement that only a still-active Change modifies keeps its own main-spec row.
    if (activeChange === undefined && archivedRequirements.has(requirement)) return;
    assertRequirementRow({ rows, requirement, specPath, owner, activeChange, provenance });
  });
}

export async function assertInheritedTraceability(
  projectRoot: string,
  traceability: string,
  provenance: PlanningProvenance,
): Promise<void> {
  const rows = traceabilityRows(traceability);
  const specPaths = provenance.files
    .map(({ path }) => path)
    .filter((path) => isInheritedSpecPath(path, provenance));
  await specPaths.reduce(async (previous, specPath) => {
    await previous;
    await assertSpecTraceability({ projectRoot, specPath, rows, provenance });
  }, Promise.resolve());
}
