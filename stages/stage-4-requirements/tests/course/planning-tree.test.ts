import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import { activeChangeNames, planningTreeFiles } from "../../scripts/course/planning-tree.js";
import { commitAll, gitEnv } from "../fixtures/git-fixtures.js";

const run = promisify(execFile);

async function writePlanningTree(repository: string): Promise<void> {
  await mkdir(resolve(repository, "openspec/specs/credit-calculator"), { recursive: true });
  await mkdir(resolve(repository, "openspec/changes/archive/old-change"), { recursive: true });
  await mkdir(resolve(repository, "openspec/changes/add-limit"), { recursive: true });
  await writeFile(resolve(repository, "openspec/specs/credit-calculator/spec.md"), "# Spec\n");
  await writeFile(
    resolve(repository, "openspec/changes/archive/old-change/proposal.md"),
    "# Old\n",
  );
  await writeFile(resolve(repository, "openspec/changes/add-limit/proposal.md"), "# Limit\n");
}

async function planningRepository(
  addEntry: (repository: string) => Promise<void>,
): Promise<{ repository: string; commit: string }> {
  const repository = await mkdtemp(resolve(tmpdir(), "planning-tree-"));
  await run("git", ["init", "--quiet", repository], { env: gitEnv });
  await writePlanningTree(repository);
  await addEntry(repository);
  const commit = await commitAll(repository, "planning");
  return { repository, commit };
}

test("planning tree lists regular files in code-unit order and names active Changes", async () => {
  const { repository, commit } = await planningRepository(() => Promise.resolve());
  try {
    const files = await planningTreeFiles(repository, commit);
    assert.deepEqual(
      files.map(({ path }) => path),
      [
        "openspec/changes/add-limit/proposal.md",
        "openspec/changes/archive/old-change/proposal.md",
        "openspec/specs/credit-calculator/spec.md",
      ],
    );
    assert.ok(files.every(({ blob }) => /^[0-9a-f]{40}$/u.test(blob)));
    assert.deepEqual(activeChangeNames(files), ["add-limit"]);
  } finally {
    await rm(repository, { recursive: true, force: true });
  }
});

const unsupportedEntries = [
  [
    "a symlink",
    "120000",
    (repository: string) =>
      symlink("spec.md", resolve(repository, "openspec/specs/credit-calculator/link.md")),
  ],
  [
    "an executable file",
    "100755",
    async (repository: string) => {
      const path = resolve(repository, "openspec/changes/add-limit/run.sh");
      await writeFile(path, "#!/bin/sh\n");
      await chmod(path, 0o755);
    },
  ],
] as const;

unsupportedEntries.forEach(([kind, mode, addEntry]) => {
  test(`planning tree refuses ${kind}, so stage and verify reject it alike`, async () => {
    const { repository, commit } = await planningRepository(addEntry);
    try {
      await assert.rejects(
        planningTreeFiles(repository, commit),
        new RegExp(`planning source contains unsupported entry: ${mode} `, "u"),
      );
    } finally {
      await rm(repository, { recursive: true, force: true });
    }
  });
});
