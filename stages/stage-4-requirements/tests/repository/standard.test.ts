import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";

import { verifyStandard } from "../../standards/verify-hash.ts";

const root = resolve(import.meta.dirname, "../..");

interface Checks {
  scripts: string[];
  hooks: Record<string, string[]>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

async function readJson(path: string): Promise<Record<string, unknown>> {
  const parsed: unknown = JSON.parse(await readFile(resolve(root, path), "utf8"));
  assert.ok(isRecord(parsed), `${path} is an object`);
  return parsed;
}

async function readChecks(): Promise<Checks> {
  const checks = await readJson("standards/checks.json");
  assert.ok(isStringArray(checks.scripts));
  assert.ok(isRecord(checks.hooks));
  const hooks = Object.fromEntries(
    Object.entries(checks.hooks).map(([hook, names]) => {
      assert.ok(isStringArray(names), hook);
      return [hook, names];
    }),
  );
  return { scripts: checks.scripts, hooks };
}

async function readScripts(): Promise<Record<string, string>> {
  const scripts = (await readJson("package.json")).scripts;
  assert.ok(isRecord(scripts));
  return Object.fromEntries(
    Object.entries(scripts).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

test("the copied shared standard matches the hashes of its version", () => {
  assert.deepEqual(verifyStandard(resolve(root, "standards")), []);
});

test("package.json has every script of the shared standard and format only checks", async () => {
  const [{ scripts: required }, scripts] = await Promise.all([readChecks(), readScripts()]);
  required.forEach((name) => {
    assert.equal(typeof scripts[name], "string", `missing script ${name}`);
  });
  assert.match(scripts.format ?? "", /prettier --check /u);
});

function installTools(cwd: string) {
  const bin = resolve(cwd, "node_modules/.bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(resolve(bin, "eslint"), "#!/bin/sh\necho lint >> calls\n", { mode: 0o755 });
  writeFileSync(resolve(bin, "tsx"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
}

function installHooks(cwd: string) {
  const copy = (source: string, target = source) => {
    copyFileSync(resolve(root, source), resolve(cwd, target));
  };
  mkdirSync(resolve(cwd, "scripts/structure"), { recursive: true });
  copy("scripts/structure/check-staging.ts");
  copy(".githooks/pre-commit", ".git/hooks/pre-commit");
  copy(".githooks/pre-push", ".git/hooks/pre-push");
}

// Git in the test must not see the caller's repository, hooks or global settings.
function isolatedGitEnv(): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
  };
}

function repository() {
  const cwd = mkdtempSync(resolve(tmpdir(), "hook-test-"));
  const env = isolatedGitEnv();
  const git = (...args: string[]) => execFileSync("git", args, { cwd, env, encoding: "utf8" });
  git("init", "-q");
  installTools(cwd);
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  git("init", "--bare", "-q", "remote.git");
  installHooks(cwd);
  writeFileSync(resolve(cwd, ".git/info/exclude"), "/calls\n/node_modules/\n/remote.git/\n");
  git("add", "scripts/structure/check-staging.ts");
  const write = (file: string, data: string) => {
    writeFileSync(resolve(cwd, file), data);
  };
  const commit = () =>
    spawnSync("git", ["commit", "-qm", "sample"], { cwd, env, encoding: "utf8" });
  const calls = () =>
    readFileSync(resolve(cwd, "calls"), "utf8").trim().split("\n").filter(Boolean);
  return {
    git,
    write,
    commit,
    calls,
    cleanup: () => {
      rmSync(cwd, { recursive: true, force: true });
    },
  };
}

// Keep the real check chain and replace expensive leaf commands with observable scripts.
async function fixturePackage(mode = "commit"): Promise<string> {
  const scripts = await readScripts();
  const probes = Object.fromEntries(
    Object.keys(scripts).map((name) => [
      name,
      `echo ${name} >> calls${name === mode ? " && exit 1" : ""}`,
    ]),
  );
  return JSON.stringify({
    scripts: {
      ...probes,
      lint: mode === "push" ? scripts.lint : probes.lint,
      check: scripts.check,
      "format:check": scripts["format:check"],
    },
  });
}

test("Git rejects partial staging before running checks", async (t) => {
  const repo = repository();
  t.after(repo.cleanup);
  repo.write("package.json", await fixturePackage());
  repo.git("add", "package.json");
  const file = "two words.ts";
  repo.write("calls", "");
  repo.write(file, "first");
  repo.git("add", file);
  repo.write(file, "second");
  const result = repo.commit();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /git stash -k -u/u);
  assert.deepEqual(repo.calls(), []);
  repo.git("add", file);
  assert.equal(repo.commit().status, 0);
  assert.equal(repo.git("show", `HEAD:${file}`), "second");
});

test("a failed check stops the commit", async (t) => {
  const repo = repository();
  t.after(repo.cleanup);
  repo.write("package.json", await fixturePackage("lint"));
  repo.git("add", "package.json");
  assert.equal(repo.commit().status, 1);
  assert.deepEqual(repo.calls(), ["format", "lint"]);
});

test("Git runs the standard checks on commit and push", async (t) => {
  const repo = repository();
  t.after(repo.cleanup);
  const { hooks } = await readChecks();
  repo.write("package.json", await fixturePackage());
  repo.git("add", "package.json");
  assert.equal(repo.commit().status, 0);
  assert.deepEqual(repo.calls(), hooks["pre-commit"]);
  repo.write("package.json", await fixturePackage("push"));
  repo.write("calls", "");
  repo.git("push", "-q", "./remote.git", "HEAD:refs/heads/main");
  const called = repo.calls();
  hooks["pre-push"]?.forEach((name) => {
    assert.ok(called.includes(name), name);
  });
});

[true, false].forEach((tracked) => {
  test(`Git rejects a staged import from a ${tracked ? "modified" : "new"} dependency`, async (t) => {
    const repo = repository();
    t.after(repo.cleanup);
    repo.write("package.json", await fixturePackage());
    repo.git("add", "package.json");
    if (tracked) {
      repo.write("b.ts", "export {};");
      repo.git("add", "b.ts");
      assert.equal(repo.commit().status, 0);
    }
    repo.write("calls", "");
    repo.write("a.ts", 'import { value } from "./b.ts"; export default value;');
    repo.git("add", "a.ts");
    repo.write("b.ts", "export const value = 1;");
    const result = repo.commit();
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /git stash -k -u/u);
    assert.deepEqual(repo.calls(), []);
    repo.git("add", "b.ts");
    assert.equal(repo.commit().status, 0);
    assert.equal(repo.git("show", "HEAD:b.ts"), "export const value = 1;");
  });
});
