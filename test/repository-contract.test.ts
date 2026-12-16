import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";

import { parse } from "yaml";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFile(resolve(root, path), "utf8");

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
}

interface Job {
  permissions?: unknown;
  steps?: Step[];
}

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, Job>;
}

function assertTriggers(hook: string, workflow: Workflow): void {
  assert.match(hook, /^exec npm run check$/mu);
  assert.deepEqual(
    Object.keys(workflow.on),
    ["workflow_dispatch"],
    "CI is started by hand, never by a push, a pull request or a schedule",
  );
  assert.deepEqual(workflow.permissions, { contents: "read" });
}

function workflowRuns(workflow: Workflow): string[] {
  return Object.values(workflow.jobs)
    .flatMap((job) => job.steps ?? [])
    .flatMap((step) => (step.run ? [step.run.trim()] : []));
}

function findJobByRun(workflow: Workflow, pattern: RegExp): Job | undefined {
  return Object.values(workflow.jobs).find((job) =>
    (job.steps ?? []).some((step) => pattern.test(step.run ?? "")),
  );
}

function assertWorkflowJobs(workflow: Workflow): void {
  const runs = workflowRuns(workflow);
  assert.ok(runs.includes("npm run check"), "CI must run the same npm run check as pre-push");
  assert.ok(runs.includes("npm run test:e2e"), "CI must test the built page in Chrome");
  // The gitleaks job itself checks out the full history; no job widens the read-only token.
  const secretScan = findJobByRun(workflow, /\bgitleaks" git\b/u);
  assert.ok(secretScan, "CI must scan the Git history for secrets");
  assert.ok(
    (secretScan.steps ?? []).some((step) => step.with?.["fetch-depth"] === 0),
    "the secret scan needs the full history",
  );
  // npm run check no longer checks links (lychee does, and needs the program): keep its CI job.
  const linkCheck = findJobByRun(workflow, /lychee" --config lychee\.toml\b/u);
  assert.ok(linkCheck, "CI must check local links and anchors with lychee");
}

function assertPinnedActions(workflow: Workflow, workflowText: string): void {
  const steps = Object.values(workflow.jobs).flatMap((job) => job.steps ?? []);
  // Every uses: entry, including subpaths and quoted values, is pinned to a full commit SHA.
  const actions = steps.flatMap((step) => (step.uses ? [step.uses] : []));
  assert.equal(actions.length, (workflowText.match(/^\s*(?:-\s+)?uses:/gmu) ?? []).length);
  actions.forEach((action) => {
    assert.match(action, /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/u, `${action} must be pinned to a SHA`);
  });
  Object.entries(workflow.jobs).forEach(([name, job]) => {
    assert.equal(job.permissions, undefined, `job ${name} must not override permissions`);
  });
}

test("CI runs the pre-push check, the Chrome test, a link check and a full-history secret scan on pinned actions", async () => {
  const [workflowText, hook] = await Promise.all([
    read(".github/workflows/ci.yml"),
    read(".githooks/pre-push"),
  ]);
  const workflow = parse(workflowText) as Workflow;
  assertTriggers(hook, workflow);
  assertWorkflowJobs(workflow);
  assertPinnedActions(workflow, workflowText);
});

test("security policy points to private vulnerability reporting", async () => {
  assert.match(
    await read("SECURITY.md"),
    /https:\/\/github\.com\/apolenkov\/ai-pdlc-learning-stage-3\/security\/advisories\/new/u,
  );
});

test("a Store-only config leaves no local copy of the specs to edit", async (t) => {
  const config = await read("openspec/config.yaml");
  if (!/^store:\s*sdd-credit-calculator-product-meta\s*$/mu.test(config)) {
    t.skip("no Store-only config on this branch");
    return;
  }
  await Promise.all(
    ["openspec/specs", "openspec/changes"].map(async (dir) => {
      await assert.rejects(
        access(resolve(root, dir)),
        /ENOENT/u,
        `${dir} must not exist beside a Store-only config`,
      );
    }),
  );
});
