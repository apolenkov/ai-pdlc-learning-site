import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import standardChecks from "../standards/checks.json" with { type: "json" };

const root = resolve(import.meta.dirname, "..");
const pushGate = [
  ...standardChecks.hooks["pre-push"].map((name) => `npm run ${name}`),
  "npm run check:code",
  "",
].join("\n");

function shellPath(): string {
  const result = spawnSync("sh", ["-c", "command -v sh"], { encoding: "utf8" });
  assert.equal(result.status, 0, "Git hooks require a POSIX shell");
  return result.stdout.trim();
}

// Runs the real hook with stand-ins for npm and gitleaks, so no real check or scan starts.
interface Machine {
  gitleaks: "current" | "old" | "none";
  scanFails?: boolean;
}

async function push({ gitleaks, scanFails = false }: Machine) {
  const bin = await mkdtemp(join(tmpdir(), "pre-push-"));
  const stub = async (name: string, body: string) => {
    await writeFile(join(bin, name), `#!/bin/sh\n${body}\n`);
    await chmod(join(bin, name), 0o755);
  };
  try {
    await stub(
      "npm",
      `echo "npm $*"\n[ "$2" = secrets:scan ] && exit ${String(scanFails ? 1 : 0)}\nexit 0`,
    );
    // 8.19 added `gitleaks git`; an older program fails on it as on any unknown command.
    if (gitleaks !== "none") {
      await stub("gitleaks", `exit ${String(gitleaks === "old" ? 1 : 0)}`);
    }
    // Resolve the shell before isolating the hook from the real npm and gitleaks.
    return spawnSync(shellPath(), [".githooks/pre-push"], {
      cwd: root,
      encoding: "utf8",
      env: { PATH: bin },
    });
  } finally {
    await rm(bin, { recursive: true, force: true });
  }
}

test("pre-push scans for secrets first and stops when the scan fails", async () => {
  const clean = await push({ gitleaks: "current" });
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(clean.stdout, `npm run secrets:scan\n${pushGate}`);

  const leaking = await push({ gitleaks: "current", scanFails: true });
  assert.notEqual(leaking.status, 0);
  assert.equal(leaking.stdout, "npm run secrets:scan\n");
});

(["none", "old"] as const).forEach((gitleaks) => {
  test(`pre-push says so and goes on with ${gitleaks} gitleaks`, async () => {
    const result = await push({ gitleaks });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, pushGate);
    assert.match(result.stderr, /secrets were not scanned/u);
  });
});
