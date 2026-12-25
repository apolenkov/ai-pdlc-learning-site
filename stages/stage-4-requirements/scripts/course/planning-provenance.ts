import { access, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { isGitSha, isSha256 } from "../hashes.js";
import { isCredentialFreeHttpsUrl } from "../repository-url.js";

export const provenancePath = "docs/course/planning-provenance.json";
const expectedMainSpecsRoot = "openspec/specs";
const expectedPlanningWorkspace = ".workspace/planning/stage-3";

export type PlanningProvenance = Readonly<{
  schemaVersion: 1;
  source: Readonly<{
    repository: string;
    commit: string;
    workspace: typeof expectedPlanningWorkspace;
  }>;
  imports: Readonly<{
    mainSpecsRoot: typeof expectedMainSpecsRoot;
    activeChanges: readonly string[];
  }>;
  files: readonly Readonly<{
    path: string;
    blob: string;
    sha256: string;
  }>[];
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertSortedUnique(values: readonly string[], label: string): void {
  const expected = [...new Set(values)].toSorted();
  if (JSON.stringify(values) !== JSON.stringify(expected)) {
    throw new Error(`${provenancePath}: ${label} must be sorted and unique`);
  }
}

function assertSafePath(path: string, label: string): void {
  if (
    !path ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error(`${provenancePath}: unsafe ${label}: ${path}`);
  }
}

function parseProvenanceJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${provenancePath}: invalid JSON`);
  }
}

type ProvenanceRoot = Readonly<{
  source: Record<string, unknown>;
  imports: Record<string, unknown>;
  files: unknown[];
}>;

function hasProvenanceShape(value: unknown): value is {
  schemaVersion: 1;
  source: Record<string, unknown>;
  imports: Record<string, unknown>;
  files: unknown[];
} {
  return (
    isRecord(value) &&
    value.schemaVersion === 1 &&
    isRecord(value.source) &&
    isRecord(value.imports) &&
    Array.isArray(value.files)
  );
}

function readProvenanceRoot(value: unknown): ProvenanceRoot {
  if (!hasProvenanceShape(value)) {
    throw new Error(`${provenancePath}: unsupported planning provenance contract`);
  }
  return { source: value.source, imports: value.imports, files: value.files };
}

function readRepository(value: unknown): string {
  if (typeof value !== "string" || !isCredentialFreeHttpsUrl(value)) {
    throw new Error(
      `${provenancePath}: planning source repository must be a credential-free HTTPS URL`,
    );
  }
  return value;
}

function readCommit(value: unknown): string {
  if (typeof value !== "string" || !isGitSha(value)) {
    throw new Error(`${provenancePath}: planning source commit must be a full lowercase Git SHA`);
  }
  return value;
}

function readWorkspace(value: unknown): typeof expectedPlanningWorkspace {
  if (value !== expectedPlanningWorkspace) {
    throw new Error(
      `${provenancePath}: planning source workspace must be ${expectedPlanningWorkspace}`,
    );
  }
  return expectedPlanningWorkspace;
}

function readSource(source: Record<string, unknown>): PlanningProvenance["source"] {
  return {
    repository: readRepository(source.repository),
    commit: readCommit(source.commit),
    workspace: readWorkspace(source.workspace),
  };
}

function isActiveChangeName(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]*$/u.test(value) && value !== "archive";
}

function readActiveChanges(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every(isActiveChangeName)) {
    throw new Error(`${provenancePath}: invalid planning import roots`);
  }
  return value;
}

function readImports(imports: Record<string, unknown>): PlanningProvenance["imports"] {
  if (imports.mainSpecsRoot !== expectedMainSpecsRoot) {
    throw new Error(`${provenancePath}: invalid planning import roots`);
  }
  const activeChanges = readActiveChanges(imports.activeChanges);
  assertSortedUnique(activeChanges, "imports.activeChanges");
  if (activeChanges.length === 0) {
    throw new Error(`${provenancePath}: at least one active Change is required`);
  }
  return { mainSpecsRoot: expectedMainSpecsRoot, activeChanges };
}

type RawFileEntry = Readonly<{ path: string; blob: string; sha256: string }>;

function isRawFileEntry(entry: unknown): entry is RawFileEntry {
  return (
    isRecord(entry) &&
    typeof entry.path === "string" &&
    typeof entry.blob === "string" &&
    typeof entry.sha256 === "string"
  );
}

function validateFileEntry(entry: unknown, index: number): PlanningProvenance["files"][number] {
  const label = `files[${String(index)}]`;
  if (!isRawFileEntry(entry)) {
    throw new Error(`${provenancePath}: invalid ${label}`);
  }
  assertSafePath(entry.path, `${label}.path`);
  if (!isGitSha(entry.blob) || !isSha256(entry.sha256)) {
    throw new Error(`${provenancePath}: invalid hashes for ${entry.path}`);
  }
  return { path: entry.path, blob: entry.blob, sha256: entry.sha256 };
}

function readFiles(files: readonly unknown[]): PlanningProvenance["files"] {
  const entries = files.map(validateFileEntry);
  assertSortedUnique(
    entries.map(({ path }) => path),
    "files paths",
  );
  return entries;
}

export async function readPlanningProvenance(projectRoot: string): Promise<PlanningProvenance> {
  const text = await readFile(resolve(projectRoot, provenancePath), "utf8").catch(() => {
    throw new Error(
      `prepared course context is missing ${provenancePath}; ask the organizer to complete the personal import base`,
    );
  });
  const root = readProvenanceRoot(parseProvenanceJson(text));
  return {
    schemaVersion: 1,
    source: readSource(root.source),
    imports: readImports(root.imports),
    files: readFiles(root.files),
  };
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export async function requireFile(projectRoot: string, path: string): Promise<string> {
  const absolute = resolve(projectRoot, path);
  // One operation, no access() check before the read: nothing can replace the file between a
  // check and the read. Only the absence of the file is the course-context message; a folder or
  // an unreadable file is a real system error and must reach the organizer with its own code.
  return readFile(absolute, "utf8").catch((error: unknown) => {
    if (!isNotFound(error)) throw error;
    throw new Error(
      `prepared course context is missing ${path}; ask the organizer to complete the personal import base`,
    );
  });
}

const changesRoot = "openspec/changes";
const archiveRoot = "openspec/changes/archive";

function inheritedFileLocation(
  path: string,
  activeChanges: readonly string[],
): Readonly<{ change: string; rest: string }> | undefined {
  const change = activeChanges.find((name) => path.startsWith(`${changesRoot}/${name}/`));
  if (change === undefined) return undefined;
  return { change, rest: path.slice(`${changesRoot}/${change}/`.length) };
}

async function hasChangeFolder(projectRoot: string, change: string): Promise<boolean> {
  return access(resolve(projectRoot, changesRoot, change)).then(
    () => true,
    (error: unknown) => {
      if (isNotFound(error)) return false;
      throw error;
    },
  );
}

async function readArchivedCopy(
  projectRoot: string,
  change: string,
  rest: string,
): Promise<string | undefined> {
  const entries = await readdir(resolve(projectRoot, archiveRoot), { withFileTypes: true }).catch(
    (error: unknown) => {
      if (isNotFound(error)) return [];
      throw error;
    },
  );
  const latest = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((entry) => /^\d{4}-\d{2}-\d{2}-(.+)$/u.exec(entry)?.[1] === change)
    .toSorted()
    .at(-1);
  if (latest === undefined) return undefined;
  return readFile(resolve(projectRoot, archiveRoot, latest, rest), "utf8").catch(
    (error: unknown) => {
      if (isNotFound(error)) return undefined;
      throw error;
    },
  );
}

/**
 * The same inherited file as before, accepting the location `openspec archive` moved it to.
 * The archive is consulted only once `openspec/changes/<change>/` itself is gone (ENOENT), and
 * then only from the newest dated directory of that Change: never from an older one, and never
 * while the live Change folder still exists. A missing file keeps failing with the usual
 * "prepared course context is missing" error; a real I/O error is raised, not hidden.
 */
export async function requireInheritedFile(
  projectRoot: string,
  path: string,
  activeChanges: readonly string[],
): Promise<string> {
  const location = inheritedFileLocation(path, activeChanges);
  if (location === undefined) return requireFile(projectRoot, path);
  if (!(await hasChangeFolder(projectRoot, location.change))) {
    const archived = await readArchivedCopy(projectRoot, location.change, location.rest);
    if (archived !== undefined) return archived;
  }
  return requireFile(projectRoot, path);
}

// Labels are literal text; escape them so "." and the backticks around a file name match only themselves.
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

export function capturedSha(content: string, label: string): string {
  const expression = new RegExp(`${escapeRegExp(label)}:\\s*\`?([0-9a-f]{40})\`?`, "u");
  const sha = content.match(expression)?.[1];
  if (!sha) throw new Error(`docs/course/stage-3-transfer.md: missing full SHA for ${label}`);
  return sha;
}
