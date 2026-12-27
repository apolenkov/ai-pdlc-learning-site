// Unit tests run the checks on line arrays; integration tests build Git repositories like CI.

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  checkCommits,
  checkCompare,
  checkExample,
  checkResult,
  checkStart,
  type Commit,
  parseExample,
  quotes,
  readExample,
  readSnapshot,
  singleInsertion,
  singleReplacement,
  type Snapshot,
} from "./check-example.ts";
import {
  DONE,
  DRAFT,
  example,
  PILOT_001,
  problems,
  raw,
  README,
  START,
  withItem,
} from "./check-example-fixtures.ts";

const EXAMPLE = "example/limit-rows";
const MAIN = "main";
const INTENT = "intent.md";
const README_FILE = "README.md";
const NOTES = "notes.md";
const FIX_BRANCH = "fix";
const QUIET = "--quiet";
const CREATE = "--create";
const NO_FF = "--no-ff";
const PILOT_002 = "PILOT-002";
const FIX_COMMIT = "fix task id (#7)";
const FIX_TASK_MESSAGE = "fix task id";
const CHECKS = 9;

interface CommitInput {
  sha: string;
  parent: string;
  before: string[];
  after: string[];
  files?: string[];
}

const commit = ({ files = [example.file], ...rest }: CommitInput): Commit => ({
  ...rest,
  files,
});

const lesson = (): Snapshot => ({
  readme: README,
  start: START,
  final: DONE,
  commits: [
    commit({ sha: "a", parent: "base", before: START, after: DRAFT }),
    commit({ sha: "b", parent: "a", before: DRAFT, after: DONE }),
  ],
  compare: { files: [example.file], summary: "", base: START },
});

const env: NodeJS.ProcessEnv = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Сопровождающий",
  GIT_AUTHOR_EMAIL: "maintainer@course.test",
  GIT_COMMITTER_NAME: "Сопровождающий",
  GIT_COMMITTER_EMAIL: "maintainer@course.test",
};
const learner = { GIT_AUTHOR_NAME: "Ученик", GIT_AUTHOR_EMAIL: "learner@example.invalid" };

const dirs: string[] = [];

const cleanup = (): void => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
};

const repo = () => {
  const dir = mkdtempSync(join(tmpdir(), "check-example-"));
  dirs.push(dir);
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: dir, env, encoding: "utf8" });
  const save = (files: Record<string, string[] | string>, message: string, author = {}): void => {
    for (const [path, text] of Object.entries(files))
      writeFileSync(join(dir, path), Array.isArray(text) ? text.join("\n") : text);
    git("add", "--all");
    execFileSync("git", ["commit", QUIET, "--message", message], {
      cwd: dir,
      env: { ...env, ...author },
    });
  };
  git("init", QUIET, `--initial-branch=${MAIN}`);
  return { dir, git, save };
};

/** main at the starting point, example/limit-rows with the two learner commits. */
const course = () => {
  const r = repo();
  r.save({ [README_FILE]: README, [INTENT]: START }, "start");
  r.git("switch", QUIET, CREATE, EXAMPLE);
  r.save({ [INTENT]: DRAFT }, "Добавить предел выгрузки", learner);
  r.save({ [INTENT]: DONE }, "Уточнить поведение сверх предела", learner);
  r.git("switch", QUIET, MAIN);
  return r;
};

const run = (dir: string, ref = EXAMPLE): string =>
  problems(checkExample(example, readSnapshot({ dir, example, ref, env })));

const behindMain = () => {
  const r = course();
  r.git("switch", QUIET, CREATE, FIX_BRANCH);
  r.save({ [INTENT]: START.map((line) => line.replace(PILOT_001, PILOT_002)) }, FIX_TASK_MESSAGE);
  r.git("switch", QUIET, MAIN);
  r.git("merge", QUIET, "--squash", FIX_BRANCH);
  r.git("commit", QUIET, "--message", FIX_COMMIT);
  return r;
};

const outcome = (dir: string, pullRequest: boolean) =>
  checkExample(example, readSnapshot({ dir, example, ref: EXAMPLE, env }), pullRequest);

const runCli = (cwd: string, extra: NodeJS.ProcessEnv = {}) =>
  spawnSync(process.execPath, [fileURLToPath(new URL("check-example.ts", import.meta.url))], {
    cwd,
    env: { ...env, ...extra },
    encoding: "utf8",
  });

await describe("checks on line arrays", () => {
  test("the lesson passes", () => {
    assert.equal(problems(checkExample(example, lesson())), "");
  });

  test("README must quote both items, in any quotes", () => {
    assert.match(
      problems(checkStart(example, { ...lesson(), readme: "Сверьте с примером." })),
      /нет в README/,
    );
    assert.equal(quotes(`пункт „${example.item}“`, example.item), true);
    assert.equal(quotes(`пункт "${example.draft} в месяц"`, example.draft), false);
    assert.equal(quotes(`пункт ${example.draft}`, example.draft), false);
    assert.equal(quotes(`пункт «${example.draft}”`, example.draft), false);
  });
});

await describe("main and learner commits", () => {
  test("main must keep its sections and have no limit yet", () => {
    const renamed = START.map((line) => (line === "## Задача" ? "## Тикет" : line));
    assert.match(
      problems(checkStart(example, { ...lesson(), start: renamed })),
      /нет разделов: Задача/,
    );
    assert.match(
      problems(checkStart(example, { ...lesson(), start: DRAFT })),
      /исходная точка уже содержит/,
    );
  });

  test("two learner commits, touching only intent.md", () => {
    const { commits } = lesson();
    assert.match(problems(checkCommits(example, commits.slice(0, 1))), /найдено 1/);
    const stray = commits.map((c) => ({ ...c, files: [...c.files, NOTES] }));
    assert.match(problems(checkCommits(example, stray)), /лишние файлы: notes\.md$/m);
  });
});

await describe("the first learner commit", () => {
  test("the first commit adds the draft inside the section", () => {
    const outside = withItem(START, example.draft, "В CSV попадают все строки отчета.");
    const early = [
      commit({ sha: "a", parent: "base", before: START, after: DONE }),
      commit({ sha: "b", parent: "a", before: DONE, after: DONE }),
    ];
    assert.match(
      problems(checkCommits(example, early)),
      /первый коммит .*ожидалась "- Выгружается/,
    );
    const misplaced = [
      commit({ sha: "a", parent: "base", before: START, after: outside }),
      commit({ sha: "b", parent: "a", before: DRAFT, after: DONE }),
    ];
    assert.match(problems(checkCommits(example, misplaced)), /пункт вне раздела/);
  });
});

await describe("the second learner commit", () => {
  test("the second commit directly follows and replaces the draft", () => {
    const appended = [
      commit({ sha: "a", parent: "base", before: START, after: DRAFT }),
      commit({ sha: "b", parent: "a", before: DRAFT, after: withItem(DRAFT, example.item) }),
    ];
    assert.match(problems(checkCommits(example, appended)), /не сводится к замене одной строки/);
    const detached = [
      commit({ sha: "a", parent: "base", before: START, after: DRAFT }),
      commit({ sha: "b", parent: "x", before: DRAFT, after: DONE }),
    ];
    assert.match(problems(checkCommits(example, detached)), /идет не сразу за первым/);
  });
});

await describe("the final intent.md", () => {
  test("the final intent.md is main plus the item", () => {
    const moved = START.map((line) => line.replace(PILOT_001, PILOT_002));
    assert.match(
      checkResult(example, { ...lesson(), start: moved }).problem ?? "",
      /влейте main в пример/,
    );
  });

  test("on a pull request an example behind main is a warning, a broken example still fails", () => {
    const behind = {
      ...lesson(),
      start: START.map((line) => line.replace(PILOT_001, PILOT_002)),
    };
    assert.match(checkResult(example, behind).problem ?? "", /влейте main в пример/);
    const warned = checkResult(example, behind, true);
    assert.equal(warned.problem, undefined);
    assert.match(warned.warning ?? "", /отстает от main/);
    const stray = {
      ...behind,
      compare: { files: [example.file, NOTES], summary: "", base: START },
    };
    assert.match(checkResult(example, stray, true).problem ?? "", /влейте main в пример/);
    assert.deepEqual(checkResult(example, lesson(), true), {
      name: checkResult(example, lesson()).name,
    });
  });
});

await describe("the compare view and line helpers", () => {
  test("the compare view shows only the final item in intent.md", () => {
    const stray = {
      ...lesson(),
      compare: { files: [example.file, NOTES], summary: "", base: START },
    };
    assert.match(checkCompare(example, stray).problem ?? "", /лишние файлы: notes\.md/);
    const mode = {
      ...lesson(),
      compare: {
        files: [example.file],
        summary: "mode change 100644 => 100755 intent.md",
        base: START,
      },
    };
    assert.match(checkCompare(example, mode).problem ?? "", /Git покажет еще: mode change/);
    const moved = START.map((line) => line.replace(PILOT_001, PILOT_002));
    const picked = { ...lesson(), compare: { files: [example.file], summary: "", base: moved } };
    assert.match(checkCompare(example, picked).problem ?? "", /не сводится к одной новой строке/);
  });

  test("line helpers find one inserted or one replaced line", () => {
    assert.equal(singleInsertion(["a", "c"], ["a", "b", "c"]), 1);
    assert.equal(singleInsertion(["a"], ["a", "b"]), 1);
    assert.equal(singleInsertion(["a", "c"], ["a", "b", "d"]), undefined);
    assert.equal(singleReplacement(["a", "b", "c"], ["a", "x", "c"]), 1);
    assert.equal(singleReplacement(["a", "b"], ["x", "y"]), undefined);
    assert.equal(singleReplacement(["a"], ["a"]), undefined);
  });
});

test("example.json is validated when it is read", () => {
  assert.deepEqual(parseExample(raw), raw);
  assert.throws(() => parseExample(null), /ожидался объект/);
  assert.throws(() => parseExample({ ...raw, item: "" }), /поле item/);
  assert.throws(() => parseExample({ ...raw, learnerEmail: undefined }), /поле learnerEmail/);
  assert.throws(
    () => parseExample({ ...raw, requiredSections: [] }),
    /поле requiredSections должно быть/,
  );
  assert.throws(
    () => parseExample({ ...raw, requiredSections: [1] }),
    /поле requiredSections должно быть/,
  );
  assert.throws(() => readExample("{"), /^Error: example\.json: /);
  assert.deepEqual(readExample(JSON.stringify(raw)), raw);
  assert.throws(
    () => parseExample({ ...raw, targetSection: "Нет такого" }),
    /targetSection должен быть/,
  );
  assert.throws(() => parseExample({ ...raw, draft: raw.item }), /draft и item совпадают/);
});

test("GitHub and GitLab get the same request template", () => {
  const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");
  assert.equal(
    read("../.gitlab/merge_request_templates/Default.md"),
    read("../.github/pull_request_template.md"),
  );
});

await describe("Git repositories: the course layout", () => {
  afterEach(cleanup);

  test("the course layout passes, also on a detached merge commit", () => {
    const r = course();
    assert.equal(run(r.dir), "");
    r.git("switch", QUIET, CREATE, "docs");
    r.save({ "CONTRIBUTING.md": "how to help\n" }, "docs");
    r.git("switch", QUIET, "--detach", MAIN);
    r.git("merge", QUIET, NO_FF, "--message", "pull request", "docs");
    assert.equal(run(r.dir), "");
  });

  test("a CRLF working tree reads the same", () => {
    const r = course();
    r.git("config", "core.autocrlf", "true");
    rmSync(join(r.dir, INTENT));
    r.git("checkout", "--", INTENT);
    assert.match(readFileSync(join(r.dir, INTENT), "utf8"), /\r\n/);
    assert.equal(run(r.dir), "");
  });
});

await describe("Git repositories: intent.md fixes", () => {
  afterEach(cleanup);

  test("an intent.md fix on main is squash-merged, then main is merged into the example", () => {
    const r = course();
    r.git("switch", QUIET, CREATE, FIX_BRANCH);
    r.save({ [INTENT]: START.map((line) => line.replace(PILOT_001, PILOT_002)) }, FIX_TASK_MESSAGE);
    r.save({ [README_FILE]: `${README}Задача PILOT-002.\n` }, "mention the task");
    r.git("switch", QUIET, MAIN);
    r.git("merge", QUIET, "--squash", FIX_BRANCH);
    r.git("commit", QUIET, "--message", FIX_COMMIT);
    assert.match(run(r.dir), /влейте main в пример/);
    r.git("switch", QUIET, EXAMPLE);
    r.git("merge", QUIET, NO_FF, "--message", "merge main", MAIN);
    r.git("switch", QUIET, MAIN);
    assert.equal(run(r.dir), "");
  });
});

await describe("Git repositories: pull request checks", () => {
  afterEach(cleanup);

  test("a pull request warns while behind main, and a broken example still fails", () => {
    const r = behindMain();
    assert.match(problems(outcome(r.dir, false)), /влейте main в пример/);
    assert.equal(problems(outcome(r.dir, true)), "");
    assert.equal(outcome(r.dir, true).filter((item) => item.warning !== undefined).length, 1);
    const broken = behindMain();
    broken.git("switch", QUIET, EXAMPLE);
    broken.save({ [NOTES]: "note\n" }, "maintainer notes");
    broken.git("switch", QUIET, MAIN);
    assert.match(problems(outcome(broken.dir, true)), /сравнение .*лишние файлы: notes\.md/);
    assert.match(problems(outcome(broken.dir, true)), /влейте main в пример/);
  });

  test("a pull request is checked on a detached merge commit, as in Actions", () => {
    const r = course();
    r.git("switch", QUIET, CREATE, FIX_BRANCH);
    r.save({ [INTENT]: START.map((line) => line.replace(PILOT_001, PILOT_002)) }, FIX_TASK_MESSAGE);
    r.git("switch", QUIET, "--detach", MAIN);
    r.git("merge", QUIET, NO_FF, "--message", "pull request", FIX_BRANCH);
    assert.equal(problems(outcome(r.dir, true)), "");
    assert.equal(outcome(r.dir, true).filter((item) => item.warning !== undefined).length, 1);
    assert.match(problems(outcome(r.dir, false)), /влейте main в пример/);
  });
});

await describe("Git repositories: working tree", () => {
  afterEach(cleanup);

  test("a run from a subdirectory with diff.relative sees files in the root", () => {
    const r = repo();
    mkdirSync(join(r.dir, "scripts"));
    r.save({ [README_FILE]: README, [INTENT]: START, "scripts/keep": "" }, "start");
    r.git("switch", QUIET, CREATE, EXAMPLE);
    r.save({ [INTENT]: DRAFT, [NOTES]: "note\n" }, "Добавить предел выгрузки", learner);
    r.save({ [INTENT]: DONE }, "Уточнить поведение сверх предела", learner);
    r.git("switch", QUIET, MAIN);
    r.git("config", "diff.relative", "true");
    assert.match(run(join(r.dir, "scripts")), /лишние файлы: notes\.md$/m);
  });

  test("committed CRLF line endings in the example show up as a change", () => {
    const r = course();
    r.git("switch", QUIET, EXAMPLE);
    r.save({ [INTENT]: DONE.join("\r\n") }, "CRLF");
    r.git("switch", QUIET, MAIN);
    assert.match(run(r.dir), /^сравнение .*не сводится к одной новой строке$/m);
  });
});

await describe("Git repositories: the compare view", () => {
  afterEach(cleanup);

  test("a maintainer file or a cherry-picked fix on the example shows in compare", () => {
    const r = course();
    r.git("switch", QUIET, EXAMPLE);
    r.save({ [NOTES]: "note\n" }, "maintainer notes");
    r.git("switch", QUIET, MAIN);
    assert.match(run(r.dir), /сравнение .*лишние файлы: notes\.md/);
    const p = course();
    p.git("switch", QUIET, CREATE, FIX_BRANCH);
    p.save({ [INTENT]: START.map((line) => line.replace(PILOT_001, PILOT_002)) }, FIX_TASK_MESSAGE);
    p.git("switch", QUIET, MAIN);
    p.git("merge", QUIET, "--squash", FIX_BRANCH);
    p.git("commit", QUIET, "--message", FIX_COMMIT);
    p.git("switch", QUIET, EXAMPLE);
    p.git("cherry-pick", FIX_BRANCH);
    p.git("switch", QUIET, MAIN);
    assert.match(run(p.dir), /^сравнение .*не сводится к одной новой строке$/m);
  });
});

await describe("Git repositories: command line", () => {
  afterEach(cleanup);

  test("the command line lists every check and sets the exit code", () => {
    const r = course();
    const clone = repo();
    rmSync(clone.dir, { recursive: true, force: true });
    execFileSync("git", ["clone", QUIET, pathToFileURL(r.dir).href, clone.dir], { env });
    const passed = runCli(clone.dir);
    assert.equal(passed.status, 0, passed.stdout + passed.stderr);
    assert.equal(passed.stdout.split("\n").filter((line) => line.startsWith("ok ")).length, CHECKS);
    writeFileSync(join(clone.dir, README_FILE), "Сверьте с примером.\n");
    const failed = runCli(clone.dir);
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /^FAIL {2}README/m);
  });
});

await describe("Git repositories: exported example branch", () => {
  afterEach(cleanup);

  test("the command line uses the locally fetched example when the fork exposes only main", () => {
    const r = course();
    r.git("update-ref", "refs/remotes/origin/main", "HEAD");
    const result = runCli(r.dir);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout.split("\n").filter((line) => line.startsWith("ok ")).length, CHECKS);
  });

  test("a missing example gives a fetch instruction that also works for exported forks", () => {
    const r = repo();
    r.save({ [README_FILE]: README, [INTENT]: START }, "start");
    const result = runCli(r.dir);
    assert.equal(result.status, 1);
    assert.ok(
      result.stdout.includes("https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent"),
      result.stdout,
    );
    assert.match(
      result.stdout,
      /refs\/heads\/example\/limit-rows:refs\/heads\/example\/limit-rows/,
    );
  });
});

await describe("Git repositories: command line warnings", () => {
  afterEach(cleanup);

  test("on a pull request the command line warns and still succeeds", () => {
    const behind = repo();
    rmSync(behind.dir, { recursive: true, force: true });
    execFileSync("git", ["clone", QUIET, pathToFileURL(behindMain().dir).href, behind.dir], {
      env,
    });
    const warned = runCli(behind.dir, { GITHUB_EVENT_NAME: "pull_request" });
    assert.equal(warned.status, 0, warned.stdout + warned.stderr);
    assert.match(warned.stdout, /^WARN {2}итог/m);
    assert.equal(runCli(behind.dir, { GITHUB_EVENT_NAME: "push" }).status, 1);
  });
});

await describe("Git repositories: missing history", () => {
  afterEach(cleanup);

  test("a missing branch or a shallow clone fails with a hint", () => {
    const r = course();
    assert.throws(
      () => readSnapshot({ dir: r.dir, example, ref: `origin/${EXAMPLE}`, env }),
      /git fetch origin/,
    );
    const shallow = repo();
    rmSync(shallow.dir, { recursive: true, force: true });
    execFileSync(
      "git",
      [
        "clone",
        QUIET,
        "--depth",
        "1",
        "--no-single-branch",
        pathToFileURL(r.dir).href,
        shallow.dir,
      ],
      { env },
    );
    assert.throws(
      () => readSnapshot({ dir: shallow.dir, example, ref: `origin/${EXAMPLE}`, env }),
      /git fetch --unshallow/,
    );
  });
});
