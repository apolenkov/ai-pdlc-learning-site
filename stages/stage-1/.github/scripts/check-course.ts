// Checks the course template without npm. Run from the repository root:
//   node .github/scripts/check-course.ts          deterministic: exercise state, example branches at their pinned
//                                                 commits, README table
//   node .github/scripts/check-course.ts --live   also whether the example branches moved
// Links and anchors are checked by lychee (lychee.toml), not here.
// Node.js 24.2+ runs this file directly (type stripping, import.meta.main); only built-in modules are used.

import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

import { scenarios } from "./lib/markdown.ts";
import {
  checkBranchFiles,
  checkBranchSet,
  checkMainSpec,
  checkStage1Spec,
  checkStage2Spec,
  checkStage3Change,
  EXAMPLE,
  isLearnerBranch,
  type Pins,
  PINS_FILE,
  type Problem,
  readmeExampleTable,
  RESET_CHANGE,
  SUMMARY_CHANGE,
} from "./lib/rules.ts";

interface PinsResult {
  pins: Pins;
  problem: Problem | null;
}

interface PinnedContent {
  content: string;
  problem: Problem | null;
}

interface RepoData {
  files: string[];
  mainSpec: string | null;
  pins: Pins;
  pinsProblem: Problem | null;
  table: ReturnType<typeof readmeExampleTable>;
}

interface Check {
  label: string | null;
  problems: Problem[];
}

interface PinnedSpecs {
  stage1Spec: PinnedContent;
  stage2Spec: PinnedContent;
  stage3Spec: PinnedContent;
  stage3aiSpec: PinnedContent;
}

interface PinnedTasks {
  stage3ResetTasks: PinnedContent;
  stage3aiResetTasks: PinnedContent;
  stage3aiSummaryTasks: PinnedContent;
}

interface PinnedFiles extends PinnedSpecs, PinnedTasks {
  absent: Problem[];
}

interface Stage3CheckInput {
  label: string;
  branch: string;
  pins: Pins;
  must: string[];
  spec: string;
  tasks: string[];
  step2Names: string[];
}

const STAGE3_SPEC = `${RESET_CHANGE}/specs/credit-calculator/spec.md`;
const SPECIFICATION_FILE = "specification.md";
const SHORT_SHA_LENGTH = 7;
const GIT_BUFFER_MEBIBYTES = 64;
const BYTES_PER_KIBIBYTE = 1024;
const MAX_GIT_BUFFER_BYTES = GIT_BUFFER_MEBIBYTES * BYTES_PER_KIBIBYTE * BYTES_PER_KIBIBYTE;

// ---------- Repository access ----------

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: MAX_GIT_BUFFER_BYTES });
}

function hasCommit(sha: string): boolean {
  try {
    git("cat-file", "-e", `${sha}^{commit}`);
    return true;
  } catch {
    return false;
  }
}

function refHead(ref: string): string | null {
  try {
    const head = git("rev-parse", "--verify", "--quiet", ref).trim();
    return head === "" ? null : head;
  } catch {
    return null;
  }
}

function branchHead(branch: string): string | null {
  return (
    [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]
      .map((ref) => refHead(ref))
      .find((head) => head !== null) ?? null
  );
}

function show(sha: string, file: string): string {
  return git("show", `${sha}:${file}`);
}

function tree(sha: string): string[] {
  // The full tree: the commit is the root of the course, also when this folder sits inside another repository.
  return git("ls-tree", "-r", "--name-only", "--full-tree", sha)
    .split("\n")
    .filter((name) => name !== "");
}

function listFiles(): string[] {
  return [
    ...new Set(git("ls-files", "--cached", "--others", "--exclude-standard").split("\n")),
  ].filter((file) => file !== "" && statSync(file, { throwIfNoEntry: false }) !== undefined);
}

function readTree(files: string[], file: string): string | null {
  return files.includes(file) ? readFileSync(file, "utf8") : null;
}

// A missing or broken pins file is a result like any other: the checks that do not need it still print.
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isFullSha(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
}

function parsePins(text: string): PinsResult {
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed)) {
    return { pins: {}, problem: `${PINS_FILE}: expected an object of branch names and commits` };
  }
  const entries = Object.entries(parsed);
  const bad = entries.filter(([, sha]) => !isFullSha(sha)).map(([branch]) => branch);
  const good = entries.flatMap(([branch, sha]) => (isFullSha(sha) ? [[branch, sha] as const] : []));
  return {
    pins: Object.fromEntries(good),
    problem:
      bad.length > 0
        ? `${PINS_FILE}: ${bad.join(", ")}: expected a full 40-character commit SHA`
        : null,
  };
}

function readPins(): PinsResult {
  try {
    return parsePins(readFileSync(PINS_FILE, "utf8"));
  } catch (e) {
    return { pins: {}, problem: `${PINS_FILE}: ${e instanceof Error ? e.message : String(e)}` };
  }
}

function readPinned(branch: string, pins: Pins, file: string): PinnedContent {
  const sha = pins[branch];
  if (sha === undefined) return { content: "", problem: `${branch}: pinned commit is missing` };
  try {
    return { content: show(sha, file), problem: null };
  } catch {
    return {
      content: "",
      problem: `${branch}: ${file} is missing at ${sha.slice(0, SHORT_SHA_LENGTH)}`,
    };
  }
}

// ---------- Checks ----------

function runCheck(label: string, problems: Problem[]): Check {
  return { label, problems };
}

function rawProblems(problems: Problem[]): Check {
  return { label: null, problems };
}

function loadRepo(): RepoData {
  const files = listFiles();
  const { pins, problem: pinsProblem } = readPins();
  const table = readmeExampleTable(readTree(files, "README.md") ?? "");
  const mainSpec = readTree(files, SPECIFICATION_FILE);
  return { files, mainSpec, pins, pinsProblem, table };
}

function initialChecks(repo: RepoData): Check[] {
  const specProblems =
    repo.mainSpec === null ? ["specification.md is missing"] : checkMainSpec(repo.mainSpec);
  const specCheck = runCheck(
    "specification.md: four starting scenarios and the open question",
    specProblems,
  );
  const pinsCheck =
    repo.pinsProblem === null
      ? runCheck(
          `${PINS_FILE} and the README table name the same four branches`,
          checkBranchSet(repo.pins, repo.table),
        )
      : rawProblems([repo.pinsProblem]);
  return [specCheck, pinsCheck];
}

function readPinnedSpecs(pins: Pins): PinnedSpecs {
  return {
    stage1Spec: readPinned(EXAMPLE.stage1, pins, SPECIFICATION_FILE),
    stage2Spec: readPinned(EXAMPLE.stage2, pins, SPECIFICATION_FILE),
    stage3Spec: readPinned(EXAMPLE.stage3, pins, STAGE3_SPEC),
    stage3aiSpec: readPinned(EXAMPLE.stage3ai, pins, STAGE3_SPEC),
  };
}

function readPinnedTasks(pins: Pins): PinnedTasks {
  return {
    stage3ResetTasks: readPinned(EXAMPLE.stage3, pins, `${RESET_CHANGE}/tasks.md`),
    stage3aiResetTasks: readPinned(EXAMPLE.stage3ai, pins, `${RESET_CHANGE}/tasks.md`),
    stage3aiSummaryTasks: readPinned(EXAMPLE.stage3ai, pins, `${SUMMARY_CHANGE}/tasks.md`),
  };
}

function missingStageFiles(specs: PinnedSpecs, tasks: PinnedTasks): Problem[] {
  return [
    specs.stage1Spec,
    specs.stage2Spec,
    specs.stage3Spec,
    tasks.stage3ResetTasks,
    specs.stage3aiSpec,
    tasks.stage3aiResetTasks,
    tasks.stage3aiSummaryTasks,
  ].flatMap((file) => (file.problem === null ? [] : [file.problem]));
}

function stage1Check(stage1Spec: string, mainSpec: string | null): Check {
  return runCheck(
    `${EXAMPLE.stage1}: five scenarios, the clearing rule, no open questions`,
    checkStage1Spec(stage1Spec, mainSpec ?? ""),
  );
}

function stage2Check(stage1Spec: string, stage2Spec: string): Check {
  return runCheck(
    `${EXAMPLE.stage2}: eight scenarios, three distinct resets, the reset rule`,
    checkStage2Spec(stage2Spec, stage1Spec),
  );
}

function branchTree(pins: Pins, branch: string): string[] {
  const sha = pins[branch];
  return sha === undefined ? [] : tree(sha);
}

function changeFiles(change: string): string[] {
  return [`${change}/proposal.md`, `${change}/tasks.md`, `${change}/specs`];
}

function changeCheck({
  label,
  branch,
  pins,
  must,
  spec,
  tasks,
  step2Names,
}: Stage3CheckInput): Check {
  return runCheck(label, [
    ...checkBranchFiles({
      branch,
      files: branchTree(pins, branch),
      must,
      mustNot: [],
    }),
    ...checkStage3Change({ branch, spec, tasks, step2Names }),
  ]);
}

function stage3Check(files: PinnedFiles, pins: Pins, step2Names: string[]): Check {
  return changeCheck({
    label: `${EXAMPLE.stage3}: every step 2 scenario in add-reset-and-years-term, no task done`,
    branch: EXAMPLE.stage3,
    pins,
    must: [...changeFiles(RESET_CHANGE), `${RESET_CHANGE}/traceability.md`],
    spec: files.stage3Spec.content,
    tasks: [files.stage3ResetTasks.content],
    step2Names,
  });
}

function stage3aiCheck(files: PinnedFiles, pins: Pins, step2Names: string[]): Check {
  return changeCheck({
    label: `${EXAMPLE.stage3ai}: add-payment-summary next to add-reset-and-years-term, no task done`,
    branch: EXAMPLE.stage3ai,
    pins,
    must: [...changeFiles(RESET_CHANGE), ...changeFiles(SUMMARY_CHANGE)],
    spec: files.stage3aiSpec.content,
    tasks: [files.stage3aiResetTasks.content, files.stage3aiSummaryTasks.content],
    step2Names,
  });
}

function readmeTableCheck(pins: Pins, table: RepoData["table"]): Check {
  return runCheck(
    "README table: each example branch has what the table names and lacks what it excludes",
    table.flatMap((row) => {
      const sha = pins[row.branch];
      return sha === undefined
        ? []
        : checkBranchFiles({
            branch: row.branch,
            files: tree(sha),
            must: row.has,
            mustNot: row.lacks,
          });
    }),
  );
}

function pinnedBranchChecks(repo: RepoData): Check[] {
  const specs = readPinnedSpecs(repo.pins);
  const tasks = readPinnedTasks(repo.pins);
  const files: PinnedFiles = { ...specs, ...tasks, absent: missingStageFiles(specs, tasks) };
  const step2 = scenarios(specs.stage2Spec.content).map((s) => s.name);
  return [
    stage1Check(specs.stage1Spec.content, repo.mainSpec),
    stage2Check(specs.stage1Spec.content, specs.stage2Spec.content),
    stage3Check(files, repo.pins, step2),
    stage3aiCheck(files, repo.pins, step2),
    readmeTableCheck(repo.pins, repo.table),
    runCheck("example branches hold the files the checks read", files.absent),
  ];
}

function unfetchedProblem(branch: string, sha: string): Problem {
  return `${branch}: pinned commit ${sha} is not here. Fetch all branches (git fetch origin; fetch-depth: 0 in CI). If the branch was rewritten, pin its new head in ${PINS_FILE}`;
}

function liveCheck(pins: Pins): Check {
  const moved = Object.entries(pins).flatMap(([branch, sha]) => {
    const head = branchHead(branch);
    if (head === null) return [`${branch}: branch not found; fetch all branches`];
    return head === sha
      ? []
      : [
          `${branch}: moved from ${sha.slice(0, SHORT_SHA_LENGTH)} to ${head.slice(0, SHORT_SHA_LENGTH)}; review it and update ${PINS_FILE}`,
        ];
  });
  return runCheck("example branches are still at their pinned commits", moved);
}

function collectChecks(live: boolean): Check[] {
  const repo = loadRepo();
  const header = initialChecks(repo);
  const unfetched = Object.entries(repo.pins)
    .filter(([, sha]) => !hasCommit(sha))
    .map(([branch, sha]) => unfetchedProblem(branch, sha));
  const unpinned = Object.values(EXAMPLE).filter((branch) => repo.pins[branch] === undefined);
  const pinnedReady = unfetched.length === 0 && unpinned.length === 0;
  return [
    ...header,
    ...(unfetched.length > 0 ? [rawProblems(unfetched)] : []),
    ...(pinnedReady ? pinnedBranchChecks(repo) : []),
    ...(live ? [liveCheck(repo.pins)] : []),
  ];
}

function printChecks(checks: Check[]): void {
  checks
    .flatMap((check) => (check.label !== null && check.problems.length === 0 ? [check.label] : []))
    .forEach((label) => {
      console.log(`ok   ${label}`);
    });
  checks
    .flatMap((check) => check.problems)
    .forEach((problem) => {
      console.log(`FAIL ${problem}`);
    });
}

// ---------- Main ----------

function main(): number {
  const live = process.argv.includes("--live");
  const branch = git("branch", "--show-current").trim();
  if (isLearnerBranch(branch)) {
    console.log(
      `skip ${branch} is a learner branch: this check describes the unsolved template on main. Follow README.md instead.`,
    );
    return 2;
  }
  const checks = collectChecks(live);
  printChecks(checks);
  if (!live) console.log("skip example branch heads (run with --live)");
  return checks.some((check) => check.problems.length > 0) ? 1 : 0;
}

if (import.meta.main) {
  try {
    process.exit(main());
  } catch (e) {
    console.log(`FAIL ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
