import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { test } from "node:test";

import {
  assertInheritedTraceability,
  type PlanningProvenance,
} from "../../scripts/course/course-context.js";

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

async function withArchivedLateStartTree(run: (project: string) => Promise<void>): Promise<void> {
  const project = await mkdtemp(resolve(tmpdir(), "inherited-traceability-"));
  try {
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
  } finally {
    await rm(project, { recursive: true, force: true });
  }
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
