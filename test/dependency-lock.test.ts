import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const patched = [8, 0, 2] as const;

interface Lock {
  packages: Record<string, { name?: string; version?: string }>;
}

function atLeast(version: string | undefined, minimum: readonly number[]): boolean {
  const [core, prerelease] = (version ?? "").split("-", 2);
  const parts = core?.split(".").map(Number) ?? [];
  const difference = minimum
    .map((wanted, index) => [parts[index] ?? 0, wanted] as const)
    .find(([part, wanted]) => part !== wanted);
  if (!difference) return prerelease === undefined;
  return difference[0] > difference[1];
}

test("every node-tar in the lock is at least the patched 8.0.2", async () => {
  const lock = JSON.parse(await readFile(join(root, "package-lock.json"), "utf8")) as Lock;
  const entries = Object.entries(lock.packages).filter(
    ([path, entry]) => /(^|\/)node_modules\/tar$/u.test(path) || entry.name === "tar",
  );

  assert.ok(entries.length > 0, "the lock must contain node-tar");
  entries.forEach(([path, entry]) => {
    assert.ok(
      atLeast(entry.version, patched),
      `${path} is ${String(entry.version)}; node-tar before ${patched.join(".")} has high advisories`,
    );
  });
});

test("package.json overrides node-tar for the OpenSpec pin", async () => {
  const manifest = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as {
    overrides?: Record<string, string>;
  };

  assert.equal(manifest.overrides?.tar, "^8.0.2");
});
