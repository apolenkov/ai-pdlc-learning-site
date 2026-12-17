import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { mock } from "node:test";

import {
  checkContent,
  checkReference,
  checkUrl,
  localRepo,
  type Net,
  type Repo,
  resetValues,
  type Row,
  scenarioRows,
  SPEC,
} from "../check.ts";

// The tests run against the committed kit: the passing case is the real content, and every failing case
// breaks one spot in an in-memory copy of it.
export const repo = localRepo(join(import.meta.dirname, "../.."));
const SLUG = "apolenkov/ai-pdlc-learning-stage-2";
const FULL_SHA_LENGTH = 40;
const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const OPEN_QUESTIONS_NONE = "Для данного упражнения открытых вопросов нет.";

export const changed = (
  edits: Record<string, (text: string) => string>,
  added: Record<string, string> = {},
): Repo => ({
  slug: SLUG,
  files: [...repo.files, ...Object.keys(added)],
  read: (path) => added[path] ?? (edits[path] ?? ((text: string) => text))(repo.read(path)),
});

export const failing = (candidate: Repo): string[] =>
  [...checkContent(candidate)]
    .filter(([, problems]) => problems.length > 0)
    .map(([check]) => check);
export const problemsOf = (candidate: Repo, check: string): string[] =>
  checkContent(candidate).get(check) ?? [];
export const failingEdit = (file: string, edit: (text: string) => string): string[] =>
  failing(changed({ [file]: edit }));
export const problemsEdit = (
  file: string,
  edit: (text: string) => string,
  check: string,
): string[] => problemsOf(changed({ [file]: edit }), check);
export const failingSpec = (from: string, to: string): string[] =>
  failing(changed({ [SPEC]: (text) => text.replace(from, to) }));

const row = (name: string, input: string, expected: string): string =>
  `| ${name} | ${input} | ${expected} |`;
const table = (rows: readonly string[]): string =>
  ["| Сценарий | Вход | Ожидаемый результат |", "| --- | --- | --- |", ...rows].join("\n");

export const cleanGitEnv = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(process.env).flatMap(([key, value]) =>
      value !== undefined && !key.startsWith("GIT_") ? [[key, value] as const] : [],
    ),
  );

export const runLocalRepo = (dir: string): { files: string[]; content: string } => {
  const moduleUrl = new URL("../check.ts", import.meta.url).href;
  const script = [
    `import { localRepo } from ${JSON.stringify(moduleUrl)};`,
    'const found = localRepo(process.env.KIT_ROOT ?? "");',
    'process.stdout.write(found.files.join("\\n") + "\\n<<<CONTENT>>>\\n" + found.read("a.md"));',
  ].join("\n");
  const stdout = execFileSync(process.execPath, ["--input-type=module", "--eval", script], {
    encoding: "utf8",
    env: { ...cleanGitEnv(), KIT_ROOT: dir },
  });
  const [filesPart = "", content = ""] = stdout.split("\n<<<CONTENT>>>\n");
  return { files: filesPart.split("\n").filter(Boolean), content };
};

export const contractRows: Row[] = [
  { name: "a", input: "120 000 ₽; 0%; 12 месяцев", expected: "Ежемесячный платеж 10 000 ₽" },
  { name: "b", input: "120 000 ₽; 0%; 12 месяцев", expected: "Ошибка суммы" },
  { name: "c", input: "0 ₽; 16%; 240 месяцев", expected: "Ежемесячный платёж 0 ₽" },
  { name: "d", input: "120 000 ₽; 0%; 1,5 месяца", expected: "Ошибка срока" },
  { name: "e", input: "120 000 ₽; −1%; 12 месяцев", expected: "Ежемесячный платёж 10 000 ₽" },
  { name: "f", input: "-5 ₽; 16%; 240 месяцев", expected: "Ошибка суммы" },
];

export const baselineStateEdits: Record<string, (text: string) => string>[] = [
  {
    [SPEC]: (text) =>
      text.replace(
        "## Проектные замечания",
        "Действие «Сбросить» возвращает исходные значения.\n\n## Проектные замечания",
      ),
  },
  {
    [SPEC]: (text) =>
      text.replace(
        "## Проектные замечания",
        "При ошибочном вводе предыдущий результат очищается.\n\n## Проектные замечания",
      ),
  },
  {
    [SPEC]: (text) =>
      text.replace(/Что делать с предыдущим успешным результатом[^\n]*/, OPEN_QUESTIONS_NONE),
  },
  {
    "transfer.md": (text) =>
      text.replace("<40 символов из git rev-parse origin/main>", "a".repeat(FULL_SHA_LENGTH)),
  },
];

export const countedPhraseEdits: [file: string, from: string, to: string][] = [
  ["review/request.md", "три новых сценария", "два новых сценария"],
  [".github/pull_request_template.md", "пять сценариев шага 1", "четыре сценария шага 1"],
  ["AGENTS.md", "три сценария сброса", "**4** сценария сброса"],
];

const baselineRows = scenarioRows(repo.read(SPEC));
const resetValuesList = resetValues(baselineRows);
const baseRows = baselineRows.map((item) => row(item.name, item.input, item.expected));
const step1Row = row(
  "Успешный расчёт, затем ошибка",
  "Сначала 120 000 ₽; 0%; 12 месяцев, затем 1,5 месяца",
  "Сначала платёж 10 000 ₽; затем ошибка у поля срока и «—»",
);
const resetState =
  "Сумма 3 000 000 ₽, ставка 16%, срок 240 месяцев; ошибок нет, результат «—»; новый расчёт не выполняется";
export const resetRows = [
  row(
    "Сброс после успешного расчёта",
    "Рассчитать 120 000 ₽; 0%; 12 месяцев, затем нажать «Сбросить»",
    resetState,
  ),
  row(
    "Сброс после ошибки",
    "Получить ошибку срока, затем нажать «Сбросить»",
    resetState.replace("ошибок нет", "ошибка очищена"),
  ),
  row("Повторный сброс", "Нажать «Сбросить» дважды подряд", resetState),
] as const;
const closed = "\n\n" + OPEN_QUESTIONS_NONE;
export const rule =
  "### ПРАВИЛА\n\nДействие «Сбросить» возвращает сумму к 3 000 000 ₽, ставку к 16%, срок к 240 месяцам. Сброс не запускает расчёт автоматически.\n\n### СЦЕНАРИИ\n\n";
export const step1Md = table([...baseRows, step1Row]) + closed;
export const step2Md = (rows: readonly string[] = resetRows, text: string = rule): string =>
  text + table([...baseRows, step1Row, ...rows]) + closed;
export const referenceProblems = (s1: string, s2: string): string[] =>
  checkReference(baselineRows, resetValuesList, [s1, s2]);

export const referenceCases: [string, string, RegExp][] = [
  [step1Md.replace("41 738 ₽", "41 700 ₽"), step2Md(), /baseline scenarios differ/],
  [step1Md, step2Md().replace("ошибка у поля срока", "старый платёж"), /step 1 scenarios changed/],
  [step1Md, step2Md(resetRows.slice(0, 2)), /reset scenarios/],
  [
    step1Md,
    step2Md([
      resetRows[0],
      resetRows[1].replace("Получить ошибку срока", "Ввести значения"),
      resetRows[2],
    ]),
    /lacks its precondition/,
  ],
  [
    step1Md,
    step2Md([resetRows[0], resetRows[1].replace("ошибка очищена", "ошибка срока"), resetRows[2]]),
    /leaves an error on screen/,
  ],
  [
    step1Md,
    step2Md([resetRows[0], resetRows[1], resetRows[2].replace("«—»", "10 000 ₽")]),
    /does not clear the result/,
  ],
  [
    step1Md,
    step2Md([
      resetRows[0],
      resetRows[1],
      resetRows[2].replace("; новый расчёт не выполняется", ""),
    ]),
    /does not rule out a calculation/,
  ],
  [
    step1Md,
    step2Md(resetRows, rule.replace("240 месяцам", "120 месяцам")),
    /reset rule does not name/,
  ],
  [
    step1Md,
    step2Md(resetRows, rule.replace("Сброс не запускает расчёт автоматически.", "")),
    /does not calculate is missing/,
  ],
  [step1Md.replace(OPEN_QUESTIONS_NONE, ""), step2Md(), /step 1 reference: the open question/],
];

const pages: Record<string, string> = {
  "https://course.test/a.html": '<meta http-equiv="refresh" content="0;url=ru/a.html">',
  "https://course.test/ru/a.html": '<h2 id="jira">Jira</h2>',
};
const branches = new Map([
  ["course/example/one", "1".repeat(FULL_SHA_LENGTH)],
  ["course/example/two", "2".repeat(FULL_SHA_LENGTH)],
]);
const netGet = (url: string): Promise<{ status: number; body: string }> => {
  if (url.startsWith("https://raw.githubusercontent.com/o/r/"))
    return Promise.resolve({
      status: url.includes("/main/") ? HTTP_OK : HTTP_NOT_FOUND,
      body: "",
    });
  const page = pages[url];
  return Promise.resolve(
    page === undefined ? { status: HTTP_NOT_FOUND, body: "" } : { status: HTTP_OK, body: page },
  );
};
const netHeads = (repoUrl: string, wanted: string[]): Promise<Map<string, string>> => {
  if (repoUrl !== "https://github.com/o/r.git")
    return Promise.reject(new Error("repository not found"));
  return Promise.resolve(
    new Map([...branches].filter(([branch]) => wanted.length === 0 || wanted.includes(branch))),
  );
};
export const getMock = mock.fn(netGet);
export const net: Net = { get: getMock, heads: netHeads };
export const site: Repo = { slug: "o/r", files: [".github/workflows/check.yml"], read: () => "" };

export const expectUrlOk = async (url: string): Promise<void> => {
  assert.equal(await checkUrl(url, site, net), undefined);
};

export const expectUrlProblem = async (url: string, expected: RegExp): Promise<void> => {
  assert.match((await checkUrl(url, site, net)) ?? "", expected);
};
