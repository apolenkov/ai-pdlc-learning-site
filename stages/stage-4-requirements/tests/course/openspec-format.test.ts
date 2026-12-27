import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  stageCourseImport,
  verifyCourseImport,
} from "../../scripts/course/prepare-course-import.js";
import {
  createMetaFromStage,
  createPlanningSource,
  run,
} from "../fixtures/course-import-fixtures.js";
import { commitAll, forEachSequential } from "../fixtures/git-fixtures.js";

const root = resolve(import.meta.dirname, "../..");
const prettier = fileURLToPath(import.meta.resolve("prettier/bin/prettier.cjs"));
const openspec = resolve(
  fileURLToPath(import.meta.resolve("@fission-ai/openspec")),
  "../../bin/openspec.js",
);
const changes = ["add-payment-summary", "add-reset-and-years-term"];

// The kit's own Prettier settings and ignore list, on the files of a prepared repository.
function checkFormat(cwd: string, ...options: string[]) {
  const args = [prettier, "--check", "openspec/**/*.md", ...options];
  return run(process.execPath, args, { cwd });
}

async function prepareRepository(fixture: string) {
  const { source } = await createPlanningSource(fixture, changes);
  // Imported specs keep this compact form: neither the import nor the archive may reformat them.
  await writeFile(
    resolve(source, "openspec/changes/add-payment-summary/specs/credit-calculator/spec.md"),
    "## ADDED Requirements\n\n### Requirement: add-payment-summary\n\nThe system SHALL show the total.\n\n#### Scenario: Total\n- **WHEN** a payment is shown\n- **THEN** the total is shown\n",
  );
  const commit = await commitAll(source, "planning as the learner wrote it");
  const staged = resolve(fixture, "staged");
  await stageCourseImport({ source, commit, output: staged });
  const target = await createMetaFromStage(fixture, "meta", {
    staged,
    sourceCommit: commit,
    changes,
  });
  await forEachSequential(
    [".prettierignore", "prettier.config.ts", "standards/prettier.json"],
    (file) => cp(resolve(root, file), resolve(target, file)),
  );
  await commitAll(target, "format settings of the kit");
  return { source, target };
}

test("the format check accepts an exact import and the files openspec archive writes", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "openspec-format-"));
  try {
    const { source, target } = await prepareRepository(fixture);
    await assert.rejects(
      checkFormat(target, "--ignore-path", "/dev/null"),
      /changes\/add-payment-summary\/specs/u,
    );
    await checkFormat(target);
    await verifyCourseImport(source, target);

    await forEachSequential(changes, async (change) => {
      await run(process.execPath, [openspec, "archive", change, "--yes"], {
        cwd: target,
        env: { ...process.env, OPENSPEC_TELEMETRY: "0" },
      });
    });
    await assert.rejects(
      checkFormat(target, "--ignore-path", "/dev/null"),
      /openspec\/specs\/credit-calculator\/spec\.md/u,
    );
    await checkFormat(target);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
