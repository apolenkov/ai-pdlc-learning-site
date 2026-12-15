import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";

import { rulesText, scenarios, section } from "./lib/markdown.ts";
import {
  checkBranchFiles,
  checkBranchSet,
  checkMainSpec,
  checkStage1Spec,
  checkStage2Spec,
  checkStage3Change,
  isLearnerBranch,
  readmeExampleTable,
} from "./lib/rules.ts";

const table = (rows: string[][]) =>
  [
    "| Сценарий | Вход | Ожидаемый результат |",
    "| --- | --- | --- |",
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");
const START = [
  ["Обычная ставка", "3 000 000 ₽; 16%; 240 месяцев", "Ежемесячный платёж 41 738 ₽"],
  ["Нулевая ставка", "120 000 ₽; 0%; 12 месяцев", "Ежемесячный платёж 10 000 ₽"],
  ["Недопустимая сумма", "0 ₽; 16%; 240 месяцев", "Ошибка суммы"],
  ["Недопустимый срок", "120 000 ₽; 0%; 1,5 месяца", "Ошибка срока"],
];
const FIFTH = [
  "Успешный расчёт, затем ошибка",
  "Сначала 120 000 ₽; 0%; 12 месяцев, затем 1,5 месяца",
  "Сначала 10 000 ₽; затем ошибка у поля срока и «—»",
];
const INITIAL = "Сумма 3 000 000 ₽, ставка 16%, срок 240 месяцев; результат «—»";
const RESET_SUCCESS = ["Сброс после успешного расчёта", "Расчёт, затем «Сбросить»", INITIAL];
const RESET_ERROR = ["Сброс после ошибки", "Ошибка, затем «Сбросить»", INITIAL];
const RESET_REPEAT = ["Повторный сброс", "«Сбросить» дважды", INITIAL];
const RESETS = [RESET_SUCCESS, RESET_ERROR, RESET_REPEAT];
const spec = (rules: string, rows: string[][], open: string) =>
  `# Кредитный калькулятор\n\n## Требования и сценарии\n\n${rules}\n\n${table(rows)}\n\n## Открытые вопросы\n\n${open}\n\n## Условия готовности\n\nТекст.\n`;
const NONE = "Для данного упражнения открытых вопросов нет.";
const MAIN = spec(
  "Допустимы положительные значения.",
  START,
  "Что делать с предыдущим результатом: сохранять или очищать?",
);
const RULE =
  "При ошибочном вводе предыдущий результат очищается и заменяется на «—». Сообщение об ошибке указывает ошибочное поле.";
const RESET_RULE =
  "Действие «Сбросить» возвращает исходные значения и «—». Сброс не запускает расчёт автоматически.";
const STAGE1 = spec(RULE, [...START, FIFTH], NONE);
const STAGE2 = spec(`${RULE}\n\n${RESET_RULE}`, [...START, FIFTH, ...RESETS], NONE);
const README_EXAMPLE = [
  "## Разобранный пример",
  "",
  "| Ветка | Что сверять | Чего в ветке нет |",
  "| --- | --- | --- |",
  "| `course/example/stage-1-error-result` | `specification.md`: сценарии | `intents/clear-calculation-result.md` |",
  "| `course/example/stage-3-reset-years` | change `add-reset-and-years-term` в `openspec/changes/` | `specification.md` и `intents/` |",
  "",
  "## Дальше",
].join("\n");

void describe("Markdown helpers", () => {
  it("reads the scenario table and ignores tables inside code fences, even a longer fence", () => {
    const md = `\`\`\`\`md\n\`\`\`\n${table([["Чужой", "а", "б"]])}\n\`\`\`\`\n\n${table(START)}\n\nТекст после таблицы.`;
    assert.deepEqual(
      scenarios(md).map((s) => s.name),
      START.map((r) => r[0]),
    );
  });

  it("keeps headings inside code out of sections", () => {
    const md = "## Открытые вопросы\n\nНет.\n\n```\n## Не раздел\n```\n\nЕщё.\n\n## Дальше\n";
    assert.match(section(md, "Открытые вопросы"), /Ещё\.$/);
  });

  it("reads rules without the scenario table", () => {
    assert.equal(rulesText(spec("Правило.", RESETS, NONE)).includes("Сбросить"), false);
  });

  it("recognises learner branches", () => {
    assert.equal(isLearnerBranch("course/anna/stage-1-error-result"), true);
    assert.equal(isLearnerBranch("main"), false);
    assert.equal(isLearnerBranch(""), false);
  });
});

void describe("main specification", () => {
  it("accepts main with four scenarios and the open question", () => {
    assert.deepEqual(checkMainSpec(MAIN), []);
  });

  it("rejects main that already holds the answer", () => {
    assert.equal(checkMainSpec(STAGE1).length, 3);
  });
});

void describe("step 1 specification", () => {
  it("accepts the step 1 answer: five scenarios, the rule, no open questions", () => {
    assert.deepEqual(checkStage1Spec(STAGE1, MAIN), []);
  });

  it("rejects a step 1 answer that edits a starting scenario or drops the rule", () => {
    const found = checkStage1Spec(STAGE1.replace("41 738 ₽", "41 739 ₽").replace(RULE, ""), MAIN);
    assert.ok(found.some((p) => p.includes("«Обычная ставка» changed")));
    assert.ok(found.some((p) => p.includes("rule «previous result")));
  });

  it("does not take «—» in the table for the rule", () => {
    const found = checkStage1Spec(STAGE1.replace(" и заменяется на «—»", ""), MAIN);
    assert.ok(found.some((p) => p.includes("rule «previous result")));
  });

  it("reports only the missing scenario when step 1 has four scenarios", () => {
    assert.deepEqual(checkStage1Spec(spec(RULE, START, NONE), MAIN), [
      "course/example/stage-1-error-result specification.md: expected 5 scenarios, found 4",
    ]);
  });

  it("rejects a step 1 answer with a sixth scenario or a remaining open question", () => {
    const found = checkStage1Spec(spec(RULE, [...START, FIFTH, FIFTH], "Вопрос остался."), MAIN);
    assert.ok(found.some((p) => p.includes("expected 5 scenarios, found 6")));
    assert.ok(found.some((p) => p.includes("open questions")));
  });
});

void describe("step 2 specification", () => {
  it("accepts the step 2 answer", () => {
    assert.deepEqual(checkStage2Spec(STAGE2, STAGE1), []);
  });

  it("rejects step 2 without the reset rule even though the table mentions «Сбросить»", () => {
    assert.ok(
      checkStage2Spec(STAGE2.replace(RESET_RULE, ""), STAGE1).some((p) => p.includes("reset rule")),
    );
  });

  it("rejects a repeated reset scenario and a reset that does not end in the initial state", () => {
    const repeated = spec(
      `${RULE}\n\n${RESET_RULE}`,
      [...START, FIFTH, RESET_SUCCESS, RESET_ERROR, RESET_ERROR],
      NONE,
    );
    assert.ok(
      checkStage2Spec(repeated, STAGE1).some((p) => p.includes("expected the reset scenarios")),
    );
    const partial = STAGE2.replace(
      `«Сбросить» дважды | ${INITIAL}`,
      "«Сбросить» дважды | Ничего не меняется",
    );
    assert.ok(
      checkStage2Spec(partial, STAGE1).some((p) =>
        p.includes("«Повторный сброс» must end in the initial state"),
      ),
    );
  });
});

void describe("step 3 change", () => {
  it("requires step 2 scenarios in the step 3 change and no finished task", () => {
    const changeSpec = ["#### Scenario: Обычная ставка", "#### Scenario: Повторный сброс"].join(
      "\n",
    );
    assert.deepEqual(
      checkStage3Change({
        branch: "b",
        spec: changeSpec,
        tasks: ["- [ ] 1.1 Задача"],
        step2Names: ["Обычная ставка", "Повторный сброс"],
      }),
      [],
    );
    const found = checkStage3Change({
      branch: "b",
      spec: changeSpec,
      tasks: ["- [x] 1.1 Задача"],
      step2Names: ["Обычная ставка", "Сброс после ошибки"],
    });
    assert.deepEqual(found, [
      "b: step 2 scenarios missing from the change: Сброс после ошибки",
      "b: tasks.md #1 marks a task done; the example stops before Apply",
      "b: tasks.md #1 has no open tasks",
    ]);
  });
});

void describe("README example table", () => {
  it("reads branch names, what each branch has and what it lacks from the README table", () => {
    assert.deepEqual(readmeExampleTable(README_EXAMPLE), [
      {
        branch: "course/example/stage-1-error-result",
        has: ["specification.md"],
        lacks: ["intents/clear-calculation-result.md"],
      },
      {
        branch: "course/example/stage-3-reset-years",
        has: ["openspec/changes/add-reset-and-years-term", "openspec/changes"],
        lacks: ["specification.md", "intents"],
      },
    ]);
  });

  it("requires the pins and the README table to name the same four branches", () => {
    const found = checkBranchSet(
      { "course/example/stage-1-error-result": "a" },
      readmeExampleTable(README_EXAMPLE),
    );
    assert.equal(found.length, 2);
  });
});

void describe("README branch file check", () => {
  it("fails when the README table names a change the branch does not have", () => {
    const row = readmeExampleTable(README_EXAMPLE)[1];
    assert.ok(row);
    const files = ["openspec/changes/add-other/tasks.md"];
    assert.deepEqual(
      checkBranchFiles({ branch: row.branch, files, must: row.has, mustNot: row.lacks }),
      ["course/example/stage-3-reset-years: openspec/changes/add-reset-and-years-term is missing"],
    );
  });
});

void describe("example branch files", () => {
  it("checks what an example branch has and lacks", () => {
    const files = ["specification.md", "openspec/changes/x/proposal.md"];
    assert.deepEqual(
      checkBranchFiles({
        branch: "b",
        files,
        must: ["openspec/changes/x"],
        mustNot: ["intents"],
      }),
      [],
    );
    assert.deepEqual(
      checkBranchFiles({
        branch: "b",
        files: [...files, "intents/a.md"],
        must: ["README.md"],
        mustNot: ["intents"],
      }),
      ["b: README.md is missing", "b: intents must not be in the branch"],
    );
  });
});

const script = join(import.meta.dirname, "check-course.ts");
const tempRoot = mkdtempSync(join(tmpdir(), "check-course-"));
after(() => {
  rmSync(tempRoot, { recursive: true, force: true });
});
// The script calls git too: keep the developer's own git setup (signing, hooks, templates) and any GIT_DIR or
// GIT_INDEX_FILE inherited from a hook out of the run, so the tests never commit into an outer repository.
const isolated = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

interface ThrowawayRepo {
  dir: string;
  head: string;
}

// A repository on main whose only commit holds a specification.md, with the given pins file.
function makeRepo(pins: Record<string, string>): ThrowawayRepo {
  const dir = mkdtempSync(join(tempRoot, "repo-"));
  mkdirSync(join(dir, ".github/scripts"), { recursive: true });
  writeFileSync(join(dir, "specification.md"), "# Спецификация\n");
  writeFileSync(join(dir, ".github/scripts/example-branches.json"), JSON.stringify(pins));
  const git = (...args: string[]) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
      cwd: dir,
      encoding: "utf8",
      env: isolated,
    });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  git("init", "-q", "-b", "main");
  git("add", ".");
  git("commit", "-q", "-m", "init");
  return { dir, head: git("rev-parse", "HEAD") };
}

function runScript(dir: string) {
  return spawnSync("node", [script], { cwd: dir, encoding: "utf8", env: isolated });
}

void describe("throwaway repository: pins file errors", () => {
  it("prints every result when a branch is missing from the pins file", () => {
    const { dir } = makeRepo({});
    const out = runScript(dir);
    assert.equal(out.status, 1);
    assert.match(out.stdout, /FAIL .*example-branches\.json: expected exactly/);
    assert.match(out.stdout, /FAIL specification\.md/);
    assert.doesNotMatch(out.stdout, /undefined|Command failed|invalid object name/);
  });

  it("prints every other result when the pins file is not valid JSON", () => {
    const { dir } = makeRepo({});
    writeFileSync(join(dir, ".github/scripts/example-branches.json"), "{ not json");
    const out = runScript(dir);
    assert.equal(out.status, 1);
    assert.match(out.stdout, /FAIL \.github\/scripts\/example-branches\.json: /);
    assert.match(out.stdout, /FAIL specification\.md/);
    assert.doesNotMatch(out.stdout, /undefined|Command failed|fatal:/);
  });
});

void describe("throwaway repository: invalid pin", () => {
  it("names a pin that is not a full commit SHA and prints the other results", () => {
    const { dir, head } = makeRepo({});
    const pins = {
      "course/example/stage-1-error-result": 123,
      "course/example/stage-2-reset": head,
    };
    writeFileSync(join(dir, ".github/scripts/example-branches.json"), JSON.stringify(pins));
    const out = runScript(dir);
    assert.equal(out.status, 1);
    assert.match(
      out.stdout,
      /FAIL \.github\/scripts\/example-branches\.json: course\/example\/stage-1-error-result: expected a full 40-character commit SHA/,
    );
    assert.match(out.stdout, /FAIL specification\.md/);
    assert.doesNotMatch(out.stdout, /is not a function|Command failed|fatal:/);
  });
});

void describe("throwaway repository: missing files", () => {
  it("reports a file that is missing at a pinned commit instead of stopping", () => {
    const { dir, head } = makeRepo({});
    const names = [
      "course/example/stage-1-error-result",
      "course/example/stage-2-reset",
      "course/example/stage-3-reset-years",
      "course/example/stage-3-ai-payment-summary",
    ];
    writeFileSync(
      join(dir, ".github/scripts/example-branches.json"),
      JSON.stringify(Object.fromEntries(names.map((n) => [n, head]))),
    );
    const out = runScript(dir);
    assert.equal(out.status, 1);
    assert.match(
      out.stdout,
      /FAIL course\/example\/stage-3-reset-years: openspec\/changes\/add-reset-and-years-term\/specs\/credit-calculator\/spec\.md is missing at/,
    );
    assert.doesNotMatch(out.stdout, /Command failed|fatal:/);
  });
});
