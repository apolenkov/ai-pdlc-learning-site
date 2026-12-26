import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { parse } from "yaml";

const root = resolve(import.meta.dirname, "..");

interface Workflow {
  on: Record<string, unknown>;
  jobs: Record<string, { steps?: { run?: string }[] }>;
}

async function assertMissing(relativePath: string): Promise<void> {
  await assert.rejects(
    access(join(root, relativePath)),
    (error: NodeJS.ErrnoException) => error.code === "ENOENT",
    `${relativePath} must not exist in the clean Stage 4 service template`,
  );
}

test("OpenSpec root is only the declared product Store pointer", async () => {
  const openspecRoot = join(root, "openspec");
  const entries = (await readdir(openspecRoot)).toSorted();
  const config: unknown = parse(await readFile(join(openspecRoot, "config.yaml"), "utf8"));

  assert.deepEqual(entries, ["config.yaml"]);
  assert.deepEqual(config, { schema: "spec-driven", store: "sdd-credit-calculator-product-meta" });
});

const unsupportedPlanningPaths = [
  "openspec/specs",
  "openspec/changes",
  "docs/history",
  "docs/templates",
];

test("local planning and copied Stage 3 planning are unsupported", async () => {
  const results = await Promise.all(unsupportedPlanningPaths.map(assertMissing));
  assert.equal(results.length, unsupportedPlanningPaths.length);
});

test("CI runs the same standalone gate as pre-push", async () => {
  const [workflowText, hook] = await Promise.all([
    readFile(join(root, ".github/workflows/ci.yml"), "utf8"),
    readFile(join(root, ".githooks/pre-push"), "utf8"),
  ]);
  const workflow = parse(workflowText) as Workflow;
  const runs = Object.values(workflow.jobs)
    .flatMap((job) => job.steps ?? [])
    .flatMap((step) => (step.run ? [step.run] : []));

  assert.match(hook, /^npm run check:code$/mu);
  assert.deepEqual(
    Object.keys(workflow.on).sort(),
    ["pull_request", "workflow_dispatch"],
    "CI runs on pull requests and by hand, never on push or on a schedule",
  );
  assert.ok(runs.includes("npm run check:code"), "CI must run npm run check:code");
  // check:store needs a machine-local Store registry that a CI runner does not have.
  assert.ok(!runs.some((run) => /npm run check(?::store)?$/u.test(run)));
});

test("security policy points to private vulnerability reporting", async () => {
  const policy = await readFile(join(root, "SECURITY.md"), "utf8");

  assert.match(
    policy,
    /^\[[^\]]+\]\(https:\/\/github\.com\/apolenkov\/ai-pdlc-learning-stage-4-code\/security\/advisories\/new\)\.$/mu,
  );
});

function assertGuardedHandoffBlocks(handoff: string): void {
  // Participants paste these snippets: each must stop on the first error, and a failing
  // git status must not read as "clean" the way test -z "$(git status)" would. A block that checks
  // state with `test` or runs `git clone` or `git -C <dir> switch` has to begin with set -eu.
  const blocks = [...handoff.matchAll(/^```bash\n([\s\S]*?)^```$/gmu)].map(([, body = ""]) => body);
  const guarded = blocks.filter((body) => /^(?:test |git clone |git -C \S+ switch )/mu.test(body));
  assert.ok(guarded.length >= 2, "the handoff must keep its checking and recovery blocks");
  guarded.forEach((body) => {
    assert.ok(body.startsWith("set -eu\n"), `a handoff block must begin with set -eu:\n${body}`);
  });
}

test("developer handoff keeps current names and fail-closed shell", async () => {
  const [readme, handoff, manifest] = await Promise.all([
    readFile(join(root, "README.md"), "utf8"),
    readFile(join(root, "docs/developer-handoff.md"), "utf8"),
    readFile(join(root, "package.json"), "utf8"),
  ]);
  const legacyRepositoryNames =
    /sdd-credit-calculator-(?:example|stage-4-example|product-meta-example)/u;
  const packageJson = JSON.parse(manifest) as { name?: unknown };

  assert.doesNotMatch(readme, legacyRepositoryNames);
  assert.doesNotMatch(handoff, legacyRepositoryNames);
  assert.equal(packageJson.name, "ai-pdlc-learning-stage-4-code");
  assert.match(handoff, /CODE_DIR=.*ai-pdlc-learning-stage-4-code/u);
  assertGuardedHandoffBlocks(handoff);
  assert.match(handoff, /meta_status="\$\(git -C "\$META_DIR" status/u);
  assert.match(handoff, /code_status="\$\(git -C "\$CODE_DIR" status/u);
  assert.doesNotMatch(handoff, /test -z "\$\(git .* status/u);
});
