// What the course template and its worked-example branches must contain. Pure functions over file contents.

import { rulesText, type Scenario, scenarios, section, tableRows } from "./markdown.ts";

export type Problem = string;
export type Pins = Record<string, string>;

export const PINS_FILE = ".github/scripts/example-branches.json";
export const EXAMPLE = {
  stage1: "course/example/stage-1-error-result",
  stage2: "course/example/stage-2-reset",
  stage3: "course/example/stage-3-reset-years",
  stage3ai: "course/example/stage-3-ai-payment-summary",
} as const;
const MAIN_SCENARIOS = [
  "Обычная ставка",
  "Нулевая ставка",
  "Недопустимая сумма",
  "Недопустимый срок",
];
const RESET_SCENARIOS = ["Сброс после успешного расчёта", "Сброс после ошибки", "Повторный сброс"];
const RESET_STATE = ["3 000 000 ₽", "16%", "240 месяцев", "«—»"];
const NO_OPEN_QUESTIONS = "Для данного упражнения открытых вопросов нет.";
const STAGE1_SCENARIO_COUNT = 5;
const STAGE2_SCENARIO_COUNT = 8;
export const RESET_CHANGE = "openspec/changes/add-reset-and-years-term";
export const SUMMARY_CHANGE = "openspec/changes/add-payment-summary";

interface Stage3Input {
  branch: string;
  spec: string;
  tasks: string[];
  step2Names: string[];
}

interface BranchFilesInput {
  branch: string;
  files: string[];
  must: string[];
  mustNot: string[];
}

function problemsIf(failed: boolean, message: Problem): Problem[] {
  return failed ? [message] : [];
}

/** The check describes the course template; on a learner branch a solved exercise is the expected state. */
export function isLearnerBranch(branch: string): boolean {
  return branch.startsWith("course/");
}

function sameScenario(a: Scenario, b: Scenario): boolean {
  return a.name === b.name && a.input === b.input && a.expected === b.expected;
}

function sameScenarioAt(rows: Scenario[], index: number, scenario: Scenario): boolean {
  const row = rows[index];
  return row !== undefined && sameScenario(row, scenario);
}

function scenarioChanges(
  rows: Scenario[],
  source: Scenario[],
  message: (scenario: Scenario) => Problem,
): Problem[] {
  return source.filter((scenario, i) => !sameScenarioAt(rows, i, scenario)).map(message);
}

/** main is the exercise start: four scenarios and the open question the learner resolves. */
export function checkMainSpec(md: string): Problem[] {
  const names = scenarios(md).map((s) => s.name);
  const found = names.join(", ") || "none";
  const expected = MAIN_SCENARIOS.join("|");
  return [
    ...problemsIf(
      names.join("|") !== expected,
      `specification.md: expected the four starting scenarios ${MAIN_SCENARIOS.join(", ")}; found ${String(names.length)}: ${found}`,
    ),
    ...problemsIf(
      !section(md, "Открытые вопросы").includes("сохранять или очищать"),
      "specification.md: the open question about the previous result is missing, so the exercise is already solved",
    ),
    ...problemsIf(
      rulesText(md).includes("очищается"),
      "specification.md: the clearing rule is already present, so the exercise is already solved",
    ),
  ];
}

function isFifthScenario(scenario: Scenario): boolean {
  return (
    scenario.input.includes("1,5 месяца") &&
    scenario.expected.includes("10 000 ₽") &&
    scenario.expected.includes("«—»")
  );
}

function checkStage1Rules(where: string, rules: string): Problem[] {
  const ok =
    rules.includes("предыдущий результат очищается") &&
    rules.includes("«—»") &&
    rules.includes("ошибочное поле");
  return problemsIf(
    !ok,
    `${where}: the rule «previous result is cleared to «—», the message names the field» is missing`,
  );
}

/** Step 1 answer: the four scenarios unchanged, a fifth one, the clearing rule, no open questions. */
export function checkStage1Spec(md: string, mainMd: string): Problem[] {
  const where = `${EXAMPLE.stage1} specification.md`;
  const rows = scenarios(md);
  const fifth = rows[4];
  return [
    ...problemsIf(
      rows.length !== STAGE1_SCENARIO_COUNT,
      `${where}: expected 5 scenarios, found ${String(rows.length)}`,
    ),
    ...scenarioChanges(
      rows,
      scenarios(mainMd).slice(0, MAIN_SCENARIOS.length),
      (s) => `${where}: starting scenario «${s.name}» changed or moved`,
    ),
    ...problemsIf(
      fifth !== undefined && !isFifthScenario(fifth),
      `${where}: the fifth scenario must go from 10 000 ₽ to an error on 1,5 месяца with «—»`,
    ),
    ...checkStage1Rules(where, rulesText(md)),
    ...problemsIf(
      section(md, "Открытые вопросы") !== NO_OPEN_QUESTIONS,
      `${where}: open questions must read «${NO_OPEN_QUESTIONS}»`,
    ),
  ];
}

function resetNameProblems(where: string, resets: Scenario[]): Problem[] {
  const actual = resets.map((s) => s.name);
  return problemsIf(
    actual.join("|") !== RESET_SCENARIOS.join("|"),
    `${where}: expected the reset scenarios ${RESET_SCENARIOS.join(", ")}; found ${actual.join(", ") || "none"}`,
  );
}

function resetStateProblems(where: string, scenario: Scenario): Problem[] {
  const missing = RESET_STATE.filter((value) => !scenario.expected.includes(value));
  return problemsIf(
    missing.length > 0,
    `${where}: «${scenario.name}» must end in the initial state; missing ${missing.join(", ")}`,
  );
}

function checkStage2Rules(where: string, rules: string): Problem[] {
  const ok = rules.includes("«Сбросить»") && rules.includes("не запускает расчёт");
  return problemsIf(
    !ok,
    `${where}: the reset rule (values, errors, «—», no calculation) is missing`,
  );
}

/** Step 2 answer: the five scenarios of step 1, the reset rule and the three distinct reset scenarios. */
export function checkStage2Spec(md: string, stage1Md: string): Problem[] {
  const where = `${EXAMPLE.stage2} specification.md`;
  const rows = scenarios(md);
  const resets = rows.slice(STAGE1_SCENARIO_COUNT);
  return [
    ...problemsIf(
      rows.length !== STAGE2_SCENARIO_COUNT,
      `${where}: expected 8 scenarios, found ${String(rows.length)}`,
    ),
    ...scenarioChanges(
      rows,
      scenarios(stage1Md),
      (s) => `${where}: step 1 scenario «${s.name}» changed or moved`,
    ),
    ...resetNameProblems(where, resets),
    ...resets.flatMap((s) => resetStateProblems(where, s)),
    ...checkStage2Rules(where, rulesText(md)),
  ];
}

/** Step 3: every step 2 scenario is a Scenario of the change, and no task is marked done (Apply is not allowed). */
export function checkStage3Change({ branch, spec, tasks, step2Names }: Stage3Input): Problem[] {
  const named = new Set([...spec.matchAll(/^#### Scenario:\s*(.+?)\s*$/gm)].map((m) => m[1] ?? ""));
  const lost = step2Names.filter((name) => !named.has(name));
  const lostProblems = problemsIf(
    lost.length > 0,
    `${branch}: step 2 scenarios missing from the change: ${lost.join(", ")}`,
  );
  const taskProblems = tasks.flatMap((task, i) => [
    ...problemsIf(
      /^\s*- \[[xX]\]/m.test(task),
      `${branch}: tasks.md #${String(i + 1)} marks a task done; the example stops before Apply`,
    ),
    ...problemsIf(
      !/^\s*- \[ \]/m.test(task),
      `${branch}: tasks.md #${String(i + 1)} has no open tasks`,
    ),
  ]);
  return [...lostProblems, ...taskProblems];
}

/** A name in backticks in the README table: a path (`specification.md`, `openspec/changes/`) or an OpenSpec change name. */
function tablePath(name: string): string {
  const n = name.replace(/\/$/, "");
  return name.includes("/") || /\.\w+$/.test(n) ? n : `openspec/changes/${n}`;
}

function tableNames(cell: string | undefined): string[] {
  return [...(cell ?? "").matchAll(/`([^`]+)`/g)].map((m) => tablePath(m[1] ?? ""));
}

/** Rows of the README table: branch, what the second column names (must exist) and the third (must be absent). */
export function readmeExampleTable(
  readme: string,
): { branch: string; has: string[]; lacks: string[] }[] {
  return tableRows(section(readme, "Разобранный пример"), "Ветка").map((cells) => ({
    branch: /`([^`]+)`/.exec(cells[0] ?? "")?.[1] ?? "",
    has: tableNames(cells[1]),
    lacks: tableNames(cells[2]),
  }));
}

/** What an example branch must have and must not have. */
export function checkBranchFiles({ branch, files, must, mustNot }: BranchFilesInput): Problem[] {
  const has = (file: string): boolean => files.some((x) => x === file || x.startsWith(`${file}/`));
  return [
    ...must.filter((file) => !has(file)).map((file) => `${branch}: ${file} is missing`),
    ...mustNot
      .filter((file) => has(file))
      .map((file) => `${branch}: ${file} must not be in the branch`),
  ];
}

/** The pins, the README table and the rules in this file name the same branches. */
export function checkBranchSet(pins: Pins, table: { branch: string }[]): Problem[] {
  const want = Object.values(EXAMPLE).toSorted().join(", ");
  const tableBranches = table
    .map((row) => row.branch)
    .toSorted()
    .join(", ");
  return [
    ...problemsIf(
      Object.keys(pins).toSorted().join(", ") !== want,
      `${PINS_FILE}: expected exactly ${want}`,
    ),
    ...problemsIf(tableBranches !== want, `README.md example table: expected exactly ${want}`),
  ];
}
