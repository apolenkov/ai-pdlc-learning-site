import "../fixtures/git-fixtures.js";

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import type { ServiceLock } from "../../scripts/config.js";
import { assertPinnedWorkspace } from "../../scripts/workspace.js";

const root = resolve(import.meta.dirname, "../..");
const run = promisify(execFile);

async function initRepository(fixture: string): Promise<void> {
  await run("git", ["init", "--quiet", fixture]);
  await writeFile(resolve(fixture, "README.md"), "local fixture\n");
  await run("git", ["-C", fixture, "add", "README.md"]);
  await run("git", [
    "-C",
    fixture,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "--quiet",
    "-m",
    "fixture",
  ]);
}

async function lockFor(fixture: string, repository: string): Promise<ServiceLock> {
  const { stdout } = await run("git", ["-C", fixture, "rev-parse", "HEAD"]);
  return {
    repository,
    commit: stdout.trim(),
    workspace: ".workspace/services/credit-calculator",
  };
}

async function assertPinnedInProcess(
  lock: ServiceLock,
  workspace: string,
  environment: NodeJS.ProcessEnv,
): Promise<void> {
  const moduleUrl = new URL("../../scripts/workspace.ts", import.meta.url).href;
  const script = `const { assertPinnedWorkspace } = await import(${JSON.stringify(moduleUrl)});
try {
  await assertPinnedWorkspace(JSON.parse(process.argv[2]), process.argv[1]);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}`;
  await run(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", script, workspace, JSON.stringify(lock)],
    { cwd: root, env: environment },
  );
}

interface RewriteFixture {
  readonly lock: ServiceLock;
  readonly rewrite: Readonly<{ GIT_CONFIG_GLOBAL: string; GIT_CONFIG_NOSYSTEM: string }>;
  readonly globalConfig: string;
}

async function prepareRewriteFixture(fixture: string): Promise<RewriteFixture> {
  const repository = "https://example.invalid/service.git";
  await initRepository(fixture);
  await run("git", ["-C", fixture, "remote", "add", "origin", repository]);
  const lock = await lockFor(fixture, repository);

  // The common developer setting: clone every HTTPS URL over SSH.
  const globalConfig = `${fixture}.gitconfig`; // outside the checkout, which must stay clean
  await writeFile(
    globalConfig,
    '[url "ssh://git@example.invalid/"]\n\tinsteadOf = https://example.invalid/\n',
  );
  const rewrite = { GIT_CONFIG_GLOBAL: globalConfig, GIT_CONFIG_NOSYSTEM: "1" };
  const { stdout } = await run("git", ["-C", fixture, "remote", "get-url", "origin"], {
    env: { ...process.env, ...rewrite },
  });
  assert.equal(
    stdout.trim(),
    "ssh://git@example.invalid/service.git",
    "the fixture must reproduce the rewrite",
  );
  return { lock, rewrite, globalConfig };
}

async function assertDefaultEnvironmentUsesStoredUrl(
  lock: ServiceLock,
  fixture: string,
  rewrite: Readonly<Record<string, string>>,
): Promise<void> {
  const environment = { ...process.env, ...rewrite };
  await assertPinnedInProcess(lock, fixture, environment);
  await assert.rejects(
    assertPinnedInProcess(
      { ...lock, repository: "https://example.invalid/other.git" },
      fixture,
      environment,
    ),
    /does not match locked repository/,
  );
}

test("workspace origin check reads the stored URL, so a url.insteadOf rewrite does not break it", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "meta-workspace-rewrite-"));
  try {
    const { lock, rewrite, globalConfig } = await prepareRewriteFixture(fixture);
    // Once through the environment of the process, once through the explicit parameter.
    await assertDefaultEnvironmentUsesStoredUrl(lock, fixture, rewrite);
    await assertPinnedWorkspace(lock, fixture, { ...process.env, ...rewrite });
    await rm(globalConfig, { force: true });

    // The explicit environment reaches Git: a config value injected through it changes the answer.
    const injected = {
      ...process.env,
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "remote.origin.url",
      GIT_CONFIG_VALUE_0: "https://example.invalid/injected.git",
    };
    await assert.rejects(
      assertPinnedWorkspace(lock, fixture, injected),
      /workspace origin https:\/\/example\.invalid\/injected\.git does not match/,
    );
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("workspace verification names a checkout that has no origin", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "meta-workspace-no-origin-"));
  try {
    await initRepository(fixture);
    const lock = await lockFor(fixture, "https://example.invalid/service.git");
    await assert.rejects(assertPinnedWorkspace(lock, fixture), /no origin remote URL/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

async function prepareWorkspaceFixture(fixture: string): Promise<ServiceLock> {
  await initRepository(fixture);
  await run("git", [
    "-C",
    fixture,
    "remote",
    "add",
    "origin",
    "https://example.invalid/service.git",
  ]);
  return lockFor(fixture, "https://example.invalid/service.git");
}

async function assertSnapshotMismatchesRejected(lock: ServiceLock, fixture: string): Promise<void> {
  const changedCommit = lock.commit.replace(/^./, (character) => (character === "0" ? "1" : "0"));
  await assert.rejects(
    assertPinnedWorkspace({ ...lock, commit: changedCommit }, fixture),
    /does not match locked commit/,
  );
  await assert.rejects(
    assertPinnedWorkspace({ ...lock, repository: "https://example.invalid/other.git" }, fixture),
    /does not match locked repository/,
  );
}

test("workspace verification accepts the snapshot and rejects SHA, origin and dirty state without modifying it", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "meta-workspace-"));
  try {
    const lock = await prepareWorkspaceFixture(fixture);
    await assertPinnedWorkspace(lock, fixture);
    await assertSnapshotMismatchesRejected(lock, fixture);
    await writeFile(resolve(fixture, "README.md"), "keep my local work\n");
    await assert.rejects(assertPinnedWorkspace(lock, fixture), /local changes/);
    const { stdout: diff } = await run("git", ["-C", fixture, "diff", "--", "README.md"]);
    assert.match(diff, /keep my local work/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
