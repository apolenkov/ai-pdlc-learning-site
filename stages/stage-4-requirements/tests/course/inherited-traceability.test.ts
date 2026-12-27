import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import {
  assertInheritedTraceability,
  type PlanningProvenance,
} from "../../scripts/course/course-context.js";
import { commitAll, gitEnv } from "../fixtures/git-fixtures.js";

const run = promisify(execFile);

const mainSpecPath = "openspec/specs/credit-calculator/spec.md";
const changeSpecPath = "openspec/changes/add-first/specs/credit-calculator/spec.md";
const archivedSpecPath =
  "openspec/changes/archive/2026-12-20-add-first/specs/credit-calculator/spec.md";

const provenance: PlanningProvenance = {
  schemaVersion: 1,
  source: {
    repository: "https://example.invalid/planning.git",
    commit: "a".repeat(40),
    workspace: ".workspace/planning/stage-3",
  },
  imports: { mainSpecsRoot: "openspec/specs", activeChanges: ["add-first"] },
  files: [
    { path: changeSpecPath, blob: "b".repeat(40), sha256: "c".repeat(64) },
    { path: mainSpecPath, blob: "d".repeat(40), sha256: "e".repeat(64) },
  ],
};

const importedRequirement = "Imported source behavior";
const mergedRequirement = "Payment summary";
const sourceRef = `https://example.invalid/planning.git@${"a".repeat(40)}`;

const mainRow =
  `| ${importedRequirement} | ${sourceRef}:${mainSpecPath} | ${mainSpecPath} | ` +
  "runtime status not proven | not applicable | read | pending |";
const changeRow =
  `| ${mergedRequirement} | ${sourceRef}:${changeSpecPath} | ${changeSpecPath} | ` +
  "pending implementation | openspec/changes/add-first/tasks.md: 1.1 | read | pending |";

const fullTable = [
  "| Requirement | Source | Owner | State | Task | Check | Decision |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  mainRow,
  changeRow,
  "",
].join("\n");

/** Runs `body` in a temporary project folder and removes the folder afterwards. */
async function withProject(
  prefix: string,
  body: (project: string) => Promise<void>,
): Promise<void> {
  const project = await mkdtemp(resolve(tmpdir(), prefix));
  try {
    await body(project);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}

async function withArchivedLateStartTree(run: (project: string) => Promise<void>): Promise<void> {
  await withProject("inherited-traceability-", async (project) => {
    await mkdir(dirname(resolve(project, mainSpecPath)), { recursive: true });
    await mkdir(dirname(resolve(project, archivedSpecPath)), { recursive: true });
    await writeFile(
      resolve(project, mainSpecPath),
      [
        "## Requirements",
        "",
        `### Requirement: ${importedRequirement}`,
        "",
        "The source records behavior without proving its runtime status.",
        "",
        `### Requirement: ${mergedRequirement}`,
        "",
        "The archived change added this requirement to the main spec.",
        "",
      ].join("\n"),
    );
    await writeFile(
      resolve(project, archivedSpecPath),
      [`### Requirement: ${mergedRequirement}`, "", "Archived delta copy.", ""].join("\n"),
    );
    await run(project);
  });
}

function tableWithout(row: string): string {
  return fullTable
    .split("\n")
    .filter((line) => line !== row)
    .join("\n");
}

test("inherited traceability accepts a late-start main spec after openspec archive", () =>
  withArchivedLateStartTree(async (project) => {
    await assert.doesNotReject(assertInheritedTraceability(project, fullTable, provenance));
  }));

test("inherited traceability still demands the main-spec row after the archive", () =>
  withArchivedLateStartTree(async (project) => {
    await assert.rejects(
      assertInheritedTraceability(project, tableWithout(mainRow), provenance),
      new RegExp(`missing inherited requirement row for main specs: ${importedRequirement}`, "u"),
    );
  }));

test("inherited traceability still demands the change row for a merged requirement", () =>
  withArchivedLateStartTree(async (project) => {
    await assert.rejects(
      assertInheritedTraceability(project, tableWithout(changeRow), provenance),
      new RegExp(`missing inherited requirement row for add-first: ${mergedRequirement}`, "u"),
    );
  }));

const lessonMainSpecPath = "openspec/specs/credit-calculator/spec.md";
const lessonSummarySpecPath =
  "openspec/changes/add-payment-summary/specs/credit-calculator/spec.md";
const lessonResetSpecPath =
  "openspec/changes/add-reset-and-years-term/specs/credit-calculator/spec.md";

const lessonProvenance: PlanningProvenance = {
  schemaVersion: 1,
  source: provenance.source,
  imports: {
    mainSpecsRoot: "openspec/specs",
    activeChanges: ["add-payment-summary", "add-reset-and-years-term"],
  },
  files: [
    { path: lessonSummarySpecPath, blob: "b".repeat(40), sha256: "c".repeat(64) },
    { path: lessonResetSpecPath, blob: "d".repeat(40), sha256: "e".repeat(64) },
    { path: lessonMainSpecPath, blob: "f".repeat(40), sha256: "a".repeat(64) },
  ],
};

const summaryRequirement = "Payment summary received";
const resetRequirement = "Term in whole years";
const limitRequirement = "Допустимые границы суммы";

const lessonTable = [
  "| Requirement | Source | Owner | State | Task | Check | Decision |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  `| ${summaryRequirement} | ${sourceRef}:${lessonSummarySpecPath} | ${lessonSummarySpecPath} | ` +
    "pending implementation | openspec/changes/add-payment-summary/tasks.md: 1.1 | read | pending |",
  `| ${resetRequirement} | ${sourceRef}:${lessonResetSpecPath} | ${lessonResetSpecPath} | ` +
    "pending implementation | openspec/changes/add-reset-and-years-term/tasks.md: 2.1 | read | pending |",
  "",
].join("\n");

function requirementBlock(requirement: string, note: string): string[] {
  return [`### Requirement: ${requirement}`, "", note, ""];
}

async function writeSpecFile(
  project: string,
  path: string,
  lines: readonly string[],
): Promise<void> {
  await mkdir(dirname(resolve(project, path)), { recursive: true });
  await writeFile(resolve(project, path), lines.join("\n"));
}

const archivedLessonChanges = [
  { entry: "2026-12-24-add-payment-summary", requirement: summaryRequirement },
  { entry: "2026-12-25-add-reset-and-years-term", requirement: resetRequirement },
  { entry: "2026-12-26-limit-credit-amount", requirement: limitRequirement },
];

async function withThreeArchivedLessonChanges(
  run: (project: string) => Promise<void>,
): Promise<void> {
  await withProject("inherited-traceability-lesson-", async (project) => {
    await writeSpecFile(project, lessonMainSpecPath, [
      "## Requirements",
      "",
      ...requirementBlock(summaryRequirement, "The archived payment summary change added this."),
      ...requirementBlock(resetRequirement, "The archived reset change added this."),
      ...requirementBlock(limitRequirement, "The learner's own archived change added this."),
    ]);
    await Promise.all(
      archivedLessonChanges.map(async ({ entry, requirement }) =>
        writeSpecFile(
          project,
          `openspec/changes/archive/${entry}/specs/credit-calculator/spec.md`,
          requirementBlock(requirement, "Archived delta copy."),
        ),
      ),
    );
    await run(project);
  });
}

test("inherited traceability accepts the three archives of the archive lesson", () =>
  withThreeArchivedLessonChanges(async (project) => {
    await assert.doesNotReject(
      assertInheritedTraceability(project, lessonTable, lessonProvenance),
      "the learner's own archived change must not force a main-spec row",
    );
  }));

const modifiedRequirement = "Credit amount boundaries";
const modifiedChangeSpecPath =
  "openspec/changes/adjust-credit-boundaries/specs/credit-calculator/spec.md";

const modifiedProvenance: PlanningProvenance = {
  schemaVersion: 1,
  source: provenance.source,
  imports: { mainSpecsRoot: "openspec/specs", activeChanges: ["adjust-credit-boundaries"] },
  files: [
    { path: modifiedChangeSpecPath, blob: "b".repeat(40), sha256: "c".repeat(64) },
    { path: lessonMainSpecPath, blob: "f".repeat(40), sha256: "a".repeat(64) },
  ],
};

const modifiedTable = [
  "| Requirement | Source | Owner | State | Task | Check | Decision |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  `| ${modifiedRequirement} | ${sourceRef}:${modifiedChangeSpecPath} | ${modifiedChangeSpecPath} | ` +
    "pending implementation | openspec/changes/adjust-credit-boundaries/tasks.md: 1.1 | read | pending |",
  "",
].join("\n");

async function withActiveModifiedRequirement(
  run: (project: string) => Promise<void>,
): Promise<void> {
  await withProject("inherited-traceability-modified-", async (project) => {
    await writeSpecFile(project, lessonMainSpecPath, [
      "## Requirements",
      "",
      ...requirementBlock(modifiedRequirement, "The main spec holds the requirement already."),
    ]);
    await writeSpecFile(project, modifiedChangeSpecPath, [
      "## MODIFIED Requirements",
      "",
      ...requirementBlock(modifiedRequirement, "The active change modifies this requirement."),
    ]);
    await run(project);
  });
}

test("inherited traceability demands the main-spec row for a requirement only an active change modifies", () =>
  withActiveModifiedRequirement(async (project) => {
    await assert.rejects(
      assertInheritedTraceability(project, modifiedTable, modifiedProvenance),
      new RegExp(`missing inherited requirement row for main specs: ${modifiedRequirement}`, "u"),
    );
  }));

const provenanceOnDiskPath = "docs/course/planning-provenance.json";

async function writeLateStartFiles(project: string, archivedBeforeImport: boolean): Promise<void> {
  await writeSpecFile(project, mainSpecPath, [
    "## Requirements",
    "",
    ...requirementBlock(importedRequirement, "Imported from the planning source."),
    ...requirementBlock(mergedRequirement, "The archived change added this requirement."),
  ]);
  if (!archivedBeforeImport) return;
  const templateArchivePath =
    "openspec/changes/archive/2026-12-06-enforce-spec-centric-meta-contract/specs/credit-calculator/spec.md";
  await writeSpecFile(
    project,
    templateArchivePath,
    requirementBlock(mergedRequirement, "Template archive that predates the import."),
  );
  await writeSpecFile(
    project,
    archivedSpecPath,
    requirementBlock(mergedRequirement, "Template archive that predates the import."),
  );
}

async function withGitImportedProject(
  archiveBeforeImport: boolean,
  provenanceCommitted: boolean,
  runProject: (project: string) => Promise<void>,
): Promise<void> {
  await withProject("inherited-traceability-git-", async (project) => {
    await run("git", ["init", "--quiet", project], { env: gitEnv });
    await writeLateStartFiles(project, archiveBeforeImport);
    await commitAll(project, "template history before the import");
    await mkdir(dirname(resolve(project, provenanceOnDiskPath)), { recursive: true });
    await writeFile(resolve(project, provenanceOnDiskPath), "{}\n");
    if (provenanceCommitted) {
      await commitAll(project, "personal import base records the provenance manifest");
    }
    if (!archiveBeforeImport) {
      await writeSpecFile(
        project,
        archivedSpecPath,
        requirementBlock(mergedRequirement, "Archived after the import."),
      );
      await commitAll(project, "the learner archives the imported change");
    }
    await runProject(project);
  });
}

test("inherited traceability ignores template archives that were in the repository before the import", () =>
  withGitImportedProject(true, true, async (project) => {
    await assert.rejects(
      assertInheritedTraceability(project, fullTable, provenance),
      new RegExp(`missing inherited requirement row for main specs: ${mergedRequirement}`, "u"),
      "a pre-import template archive must not exempt the imported requirement from its main-spec row",
    );
  }));

test("inherited traceability still exempts requirements archived after the import", () =>
  withGitImportedProject(false, true, async (project) => {
    await assert.doesNotReject(
      assertInheritedTraceability(project, fullTable, provenance),
      "an archive created after the import must keep exempting the merged requirement",
    );
  }));

test("inherited traceability treats archives in HEAD as pre-import while the provenance manifest is not committed yet", () =>
  withGitImportedProject(true, false, async (project) => {
    await assert.rejects(
      assertInheritedTraceability(project, fullTable, provenance),
      new RegExp(`missing inherited requirement row for main specs: ${mergedRequirement}`, "u"),
      "an uncommitted manifest still dates every archive already in HEAD before the import",
    );
  }));
