import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import { commitAll } from "../fixtures/git-fixtures.js";

const run = promisify(execFile);
const storeId = "sdd-credit-calculator-product-meta";
const repositoryRoot = resolve(import.meta.dirname, "../..");

const baseline = `## Purpose
This synthetic transfer fixture verifies cumulative planning without implementing application behavior.

## Requirements

### Requirement: Existing calculation
The system SHALL keep the existing monthly calculation.

#### Scenario: Existing behavior
- **WHEN** a valid monthly term is supplied
- **THEN** the existing result remains available

### Requirement: Existing error clearing
The system SHALL clear a previous result after invalid input.

#### Scenario: Error after success
- **WHEN** invalid input follows a successful result
- **THEN** the previous result is cleared
`;

interface ChangeFixture {
  id: string;
  requirement: string;
  scenario: string;
  tasks: readonly string[];
  dependency?: string;
}

interface TransferContext {
  fixture: string;
  source: string;
  target: string;
  staged: string;
  archive: string;
  xdgData: string;
}

async function writeChange(openspecRoot: string, fixture: ChangeFixture): Promise<void> {
  const change = resolve(openspecRoot, "changes", fixture.id);
  await mkdir(resolve(change, "specs/credit-calculator"), { recursive: true });
  await writeFile(resolve(change, ".openspec.yaml"), "schema: spec-driven\ncreated: 2026-09-05\n");
  await writeFile(
    resolve(change, "proposal.md"),
    `## Why\n\nSynthetic course transfer.\n\n## What Changes\n\n- ${fixture.requirement}\n${fixture.dependency ? `- Depends on active Change ${fixture.dependency}.\n` : ""}\n## Capabilities\n\n### Modified Capabilities\n\n- \`credit-calculator\`: cumulative training contract.\n\n## Impact\n\nPlanning only; no application implementation.\n`,
  );
  await writeFile(
    resolve(change, "design.md"),
    `## Context\n\nSynthetic fixture.\n\n## Decisions\n\n${fixture.dependency ? `Read ${fixture.dependency} before this Change.\n` : "Keep existing behavior.\n"}\n\n## Risks\n\nDocuments do not prove implementation.\n`,
  );
  await writeFile(
    resolve(change, "specs/credit-calculator/spec.md"),
    `## ADDED Requirements\n\n### Requirement: ${fixture.requirement}\n\nThe system SHALL support this synthetic requirement.\n\n#### Scenario: ${fixture.scenario}\n\n- **WHEN** the course input is used\n- **THEN** the specified observable result occurs\n`,
  );
  await writeFile(
    resolve(change, "tasks.md"),
    `${fixture.tasks.map((task, index) => `- [ ] ${String(index + 1)}.1 ${task}`).join("\n")}\n`,
  );
}

async function createSourceFixture(source: string): Promise<string> {
  await mkdir(resolve(source, "openspec/specs/credit-calculator"), { recursive: true });
  await writeFile(resolve(source, "openspec/config.yaml"), "schema: spec-driven\n");
  await writeFile(resolve(source, "openspec/specs/credit-calculator/spec.md"), baseline);
  await writeChange(resolve(source, "openspec"), {
    id: "add-reset-and-years-term",
    requirement: "Reset and year-based term",
    scenario: "Reset and half-year conversion",
    tasks: [
      "Preserve integer-month input and implement a month/year switch that does not calculate automatically; verify both modes.",
      "Implement a 0.5 year step, default 20 years and whole-month conversion; verify 0.5 to 6 and 20 to 240.",
      "Implement reset in both modes, preserving the selected mode and restoring 240 months or 20 years without recalculation.",
    ],
  });
  await run("git", ["init", "--quiet", source]);
  return commitAll(source, "R3 planning fixture");
}

async function assertSourcePlanningReady(source: string): Promise<void> {
  await run("openspec", ["validate", "--all", "--strict", "--no-interactive"], { cwd: source });
  const { stdout: localStatus } = await run(
    "openspec",
    ["status", "--change", "add-reset-and-years-term", "--json"],
    { cwd: source },
  );
  const { stdout: localInstructions } = await run(
    "openspec",
    ["instructions", "apply", "--change", "add-reset-and-years-term", "--json"],
    { cwd: source },
  );
  assert.equal((JSON.parse(localStatus) as { isComplete: boolean }).isComplete, true);
  assert.equal((JSON.parse(localInstructions) as { state: string }).state, "ready");
}

async function extractArchive(context: TransferContext, sourceSha: string): Promise<void> {
  await run("git", [
    "-C",
    context.source,
    "archive",
    "--format=tar",
    "-o",
    context.archive,
    sourceSha,
    "openspec/specs/credit-calculator/spec.md",
    "openspec/changes/add-reset-and-years-term",
  ]);
  await mkdir(context.staged, { recursive: true });
  await run("tar", ["-x", "-f", context.archive, "-C", context.staged]);
  await assert.rejects(
    readFile(resolve(context.target, "openspec/changes/add-reset-and-years-term/tasks.md"), "utf8"),
  );
}

async function populateTarget(context: TransferContext): Promise<void> {
  await cp(resolve(context.staged, "openspec/specs"), resolve(context.target, "openspec/specs"), {
    recursive: true,
  });
  await cp(
    resolve(context.staged, "openspec/changes/add-reset-and-years-term"),
    resolve(context.target, "openspec/changes/add-reset-and-years-term"),
    { recursive: true },
  );
  await writeFile(resolve(context.target, "openspec/config.yaml"), "schema: spec-driven\n");
}

async function addLimitChange(target: string): Promise<void> {
  await writeChange(resolve(target, "openspec"), {
    id: "limit-credit-amount",
    requirement: "Inclusive credit amount limits",
    scenario: "Inclusive boundaries and adjacent invalid integers",
    tasks: [
      "Implement 10 000 and 100 000 000 as valid, reject 9 999 and 100 000 001, clear the prior result, and verify all four values.",
    ],
    dependency: "add-reset-and-years-term",
  });
}

async function registerTargetStore(target: string, xdgData: string): Promise<NodeJS.ProcessEnv> {
  const environment = { ...process.env, XDG_DATA_HOME: xdgData };
  await run("openspec", ["store", "register", target, "--id", storeId, "--yes", "--json"], {
    cwd: target,
    env: environment,
  });
  await run("openspec", ["validate", "--all", "--strict", "--no-interactive", "--store", storeId], {
    cwd: target,
    env: environment,
  });
  return environment;
}

async function runStoreCommand(
  target: string,
  environment: NodeJS.ProcessEnv,
  args: readonly string[],
): Promise<string> {
  const { stdout } = await run("openspec", [...args, "--store", storeId], {
    cwd: target,
    env: environment,
  });
  return stdout;
}

async function readChangeStoreState(
  target: string,
  environment: NodeJS.ProcessEnv,
  change: string,
): Promise<{ complete: boolean; state: string }> {
  const status = await runStoreCommand(target, environment, [
    "status",
    "--change",
    change,
    "--json",
  ]);
  const instructions = await runStoreCommand(target, environment, [
    "instructions",
    "apply",
    "--change",
    change,
    "--json",
  ]);
  return {
    complete: (JSON.parse(status) as { isComplete: boolean }).isComplete,
    state: (JSON.parse(instructions) as { state: string }).state,
  };
}

async function assertChangePending(
  target: string,
  environment: NodeJS.ProcessEnv,
  change: string,
): Promise<void> {
  const result = await readChangeStoreState(target, environment, change);
  assert.equal(result.complete, true, "planning artifacts must be complete");
  assert.equal(result.state, "ready", "implementation tasks must remain ready and pending");
  assert.doesNotMatch(
    await readFile(resolve(target, "openspec/changes", change, "tasks.md"), "utf8"),
    /- \[x\]/u,
  );
}

async function assertChangesPending(target: string, environment: NodeJS.ProcessEnv): Promise<void> {
  const changes = ["add-reset-and-years-term", "limit-credit-amount"];
  await changes.reduce<Promise<void>>(
    (previous, change) => previous.then(() => assertChangePending(target, environment, change)),
    Promise.resolve(),
  );
}

async function assertTargetContent(target: string): Promise<void> {
  assert.equal(
    await readFile(resolve(target, "openspec/specs/credit-calculator/spec.md"), "utf8"),
    baseline,
  );
  const inheritedTasks = await readFile(
    resolve(target, "openspec/changes/add-reset-and-years-term/tasks.md"),
    "utf8",
  );
  assert.match(inheritedTasks, /Preserve integer-month input.*month\/year switch/u);
  assert.match(
    inheritedTasks,
    /reset in both modes.*240 months or 20 years without recalculation/u,
  );
  assert.match(
    await readFile(resolve(target, "openspec/changes/limit-credit-amount/proposal.md"), "utf8"),
    /Depends on active Change add-reset-and-years-term/u,
  );
  await assert.rejects(readFile(resolve(target, "src/app.ts"), "utf8"));
}

async function assertServiceContinuation(
  context: TransferContext,
  environment: NodeJS.ProcessEnv,
): Promise<void> {
  const serviceContinuation = resolve(context.fixture, "service-continuation");
  await mkdir(resolve(serviceContinuation, "openspec"), { recursive: true });
  await cp(
    resolve(repositoryRoot, "docs/templates/store-only-config.yaml"),
    resolve(serviceContinuation, "openspec/config.yaml"),
  );
  const { stdout: resolved } = await run("openspec", ["list", "--json"], {
    cwd: serviceContinuation,
    env: environment,
  });
  assert.equal(
    (JSON.parse(resolved) as { root: { path: string } }).root.path,
    await realpath(context.target),
  );
  await assert.rejects(
    readFile(resolve(serviceContinuation, "openspec/specs/credit-calculator/spec.md"), "utf8"),
  );
  await assert.rejects(
    readFile(
      resolve(serviceContinuation, "openspec/changes/add-reset-and-years-term/tasks.md"),
      "utf8",
    ),
  );
}

test("a personal R3 baseline and complete active Change transfer into an isolated Store with pending dependent work", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "course-transfer-"));
  try {
    const context: TransferContext = {
      fixture,
      source: resolve(fixture, "r3-source"),
      target: resolve(fixture, "r4-store"),
      staged: resolve(fixture, "staged"),
      archive: resolve(fixture, "stage-3.tar"),
      xdgData: resolve(fixture, "xdg-data"),
    };
    await mkdir(resolve(context.target, "openspec/changes/archive"), { recursive: true });
    const sourceSha = await createSourceFixture(context.source);
    await assertSourcePlanningReady(context.source);
    await extractArchive(context, sourceSha);
    await populateTarget(context);
    await addLimitChange(context.target);
    const environment = await registerTargetStore(context.target, context.xdgData);
    await assertChangesPending(context.target, environment);
    await assertTargetContent(context.target);
    await assertServiceContinuation(context, environment);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
