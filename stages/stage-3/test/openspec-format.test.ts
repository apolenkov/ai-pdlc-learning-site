import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(import.meta.dirname, "..");
const prettier = fileURLToPath(import.meta.resolve("prettier/bin/prettier.cjs"));
const openspec = resolve(
  fileURLToPath(import.meta.resolve("@fission-ai/openspec")),
  "../../bin/openspec.js",
);

function checkFormat(cwd: string, ...options: string[]) {
  const args = [prettier, "--check", "openspec/**/*.md", ...options];
  return spawnSync(process.execPath, args, { cwd, encoding: "utf8" });
}

async function writeChange(project: string) {
  const change = join(project, "openspec/changes/add-total");
  await mkdir(join(change, "specs/credit-total"), { recursive: true });
  await writeFile(join(project, "openspec/config.yaml"), "schema: spec-driven\n");
  await writeFile(join(change, "proposal.md"), "## Why\n\nShow the total.\n");
  await writeFile(join(change, "tasks.md"), "- [x] 1.1 Show the total\n");
  await writeFile(
    join(change, "specs/credit-total/spec.md"),
    "## Purpose\n\nShow the total of all payments to the borrower.\n\n## ADDED Requirements\n\n### Requirement: Total\n\nThe system SHALL show the total.\n\n#### Scenario: Total\n- **WHEN** a payment is shown\n- **THEN** the total is shown\n",
  );
  await Promise.all(
    [".prettierignore", "prettier.config.ts", "standards/prettier.json"].map((file) =>
      cp(join(root, file), join(project, file)),
    ),
  );
}

test("the format check leaves a change and its archive as OpenSpec wrote them", async () => {
  const project = await mkdtemp(join(tmpdir(), "openspec-format-"));
  try {
    await writeChange(project);
    assert.match(checkFormat(project, "--ignore-path", "/dev/null").stderr, /changes\/add-total/u);
    assert.equal(checkFormat(project).status, 0);

    execFileSync(process.execPath, [openspec, "archive", "add-total", "--yes"], {
      cwd: project,
      env: { ...process.env, OPENSPEC_TELEMETRY: "0" },
    });
    const bare = checkFormat(project, "--ignore-path", "/dev/null");
    assert.match(bare.stderr, /openspec\/specs\/credit-total\/spec\.md/u);
    assert.equal(checkFormat(project).status, 0);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
