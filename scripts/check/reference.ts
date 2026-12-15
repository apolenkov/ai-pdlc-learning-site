// The solved step 1 and step 2 branches in the step 1 repository, compared with this kit.

import { contractProblems, RESET_SCENARIOS, STEP1_NAME } from "./contract.ts";
import { flat, scenarioRows, TABLE_HEADER } from "./markdown.ts";
import type { Row } from "./types.ts";

const problemIf = (condition: boolean, problem: string): string[] => (condition ? [problem] : []);

const sameRows = (left: Row[], right: Row[]): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

const addedStep1Problems = (added: Row[]): string[] => {
  const [first] = added;
  if (added.length !== 1 || first?.name !== STEP1_NAME)
    return [
      `step 1 reference: expected one added scenario «${STEP1_NAME}», got ${JSON.stringify(added.map((row) => row.name))}`,
    ];
  return problemIf(
    !first.expected.includes("«—»") || !/ошибк/i.test(first.expected),
    `step 1 reference: «${STEP1_NAME}» must end with an error and «—»`,
  );
};

const step1Problems = (baseline: Row[], step1: Row[]): string[] => [
  ...problemIf(
    !sameRows(step1.slice(0, baseline.length), baseline),
    "step 1 reference: the baseline scenarios differ from specification.md on main",
  ),
  ...addedStep1Problems(step1.slice(baseline.length)),
];

const preconditionMissing = (precondition: RegExp | undefined, input: string): boolean =>
  precondition !== undefined && !(precondition.test(input) && input.includes("«Сбросить»"));

const resetRowProblems = (reset: string[], row: Row, index: number): string[] => {
  const precondition = RESET_SCENARIOS[index]?.[1];
  const missing = reset.filter((value) => !row.expected.includes(value));
  return [
    ...problemIf(
      preconditionMissing(precondition, row.input),
      `step 2 reference: «${row.name}» input lacks its precondition or the «Сбросить» action`,
    ),
    ...problemIf(
      missing.length > 0,
      `step 2 reference: «${row.name}» lacks reset values ${missing.join(", ")}`,
    ),
    ...problemIf(
      !row.expected.includes("«—»"),
      `step 2 reference: «${row.name}» does not clear the result to «—»`,
    ),
    ...problemIf(
      !/ошибок нет|ошибка очищена/.test(row.expected),
      `step 2 reference: «${row.name}» leaves an error on screen`,
    ),
    ...problemIf(
      !/расч[её]т не выполняется/.test(row.expected),
      `step 2 reference: «${row.name}» does not rule out a calculation`,
    ),
  ];
};

const proseBeforeTable = (md: string): string => {
  const lines = md.split("\n");
  const tableAt = lines.findIndex((line) => flat(line) === TABLE_HEADER);
  return flat(lines.slice(0, tableAt < 0 ? lines.length : tableAt).join("\n"));
};

const resetRuleNamed = (rules: string, reset: string[]): boolean =>
  rules
    .split(". ")
    .some(
      (sentence) =>
        sentence.includes("«Сбросить»") && reset.every((value) => sentence.includes(value)),
    );

const resetRuleProblems = (reset: string[], step2Md: string): string[] => [
  ...problemIf(
    !resetRuleNamed(proseBeforeTable(step2Md), reset),
    "step 2 reference: the reset rule does not name all initial values",
  ),
  ...problemIf(
    !flat(step2Md).includes("не запускает расчёт"),
    "step 2 reference: the rule that reset does not calculate is missing",
  ),
];

const CLOSED_QUESTION = "Для данного упражнения открытых вопросов нет";

const closedQuestionProblems = (references: readonly [label: string, md: string][]): string[] =>
  references.flatMap(([label, md]) =>
    md.includes(CLOSED_QUESTION) ? [] : [`${label} reference: the open question is not closed`],
  );

/**
 * The compared reference of step 2 lives in the step 1 repository: base = solved step 1, head = solved step 2.
 * Both must keep the baseline rows of this kit verbatim and add exactly the scenarios this kit promises.
 */
export function checkReference(
  baseline: Row[],
  reset: string[],
  [step1Md, step2Md]: readonly [step1Md: string, step2Md: string],
): string[] {
  const step1 = scenarioRows(step1Md);
  const step2 = scenarioRows(step2Md);
  const resets = step2.slice(step1.length);
  const wanted = RESET_SCENARIOS.map(([name]) => name);
  const resetNames = resets.map((row) => row.name);
  return [
    ...step1Problems(baseline, step1),
    ...problemIf(
      !sameRows(step2.slice(0, step1.length), step1),
      "step 2 reference: the step 1 scenarios changed",
    ),
    ...problemIf(
      JSON.stringify(resetNames) !== JSON.stringify(wanted),
      `step 2 reference: reset scenarios ${JSON.stringify(resetNames)}, expected ${JSON.stringify(wanted)}`,
    ),
    ...resets.flatMap((row, index) => resetRowProblems(reset, row, index)),
    ...resetRuleProblems(reset, step2Md),
    ...contractProblems(step2).map((problem) => `step 2 reference: ${problem}`),
    ...closedQuestionProblems([
      ["step 1", step1Md],
      ["step 2", step2Md],
    ]),
  ];
}
