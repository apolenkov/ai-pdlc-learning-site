import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

// Names of the package scripts one command calls with `npm run <name>` or `npm test`.
const calledScripts = (command: string): string[] =>
  [...command.matchAll(/npm (?:run (?<name>[\w:-]+)|(?<test>test)\b)/gu)].map(
    ({ groups }) => groups?.name ?? groups?.test ?? "",
  );

// Every script a script reaches by name, through the scripts it calls in turn.
function reachedScripts(
  scripts: Record<string, string>,
  start: string,
  seen: ReadonlySet<string> = new Set<string>(),
): ReadonlySet<string> {
  return calledScripts(scripts[start] ?? "").reduce<ReadonlySet<string>>(
    (reached, name) =>
      reached.has(name) ? reached : reachedScripts(scripts, name, new Set([...reached, name])),
    seen,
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

test("the pre-commit hook calls every pre-commit script of the standard by name", async () => {
  const [{ hooks }, hook] = await Promise.all([
    readChecks(),
    readFile(resolve(root, ".githooks/pre-commit"), "utf8"),
  ]);
  assert.deepEqual(calledScripts(hook), hooks["pre-commit"]);
});

test("npm run check, which the pre-push hook runs, reaches every pre-push script by name", async () => {
  const [{ hooks }, scripts, hook] = await Promise.all([
    readChecks(),
    readScripts(),
    readFile(resolve(root, ".githooks/pre-push"), "utf8"),
  ]);
  assert.ok(calledScripts(hook).includes("check"));
  const reached = reachedScripts(scripts, "check");
  (hooks["pre-push"] ?? []).forEach((name) => {
    assert.ok(reached.has(name), `npm run check does not reach ${name}`);
  });
});
