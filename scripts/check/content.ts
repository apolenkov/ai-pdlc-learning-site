// Offline checks of the kit: baseline contract, facts shared by the step documents, local links.

import { dirname, join, normalize, sep } from "node:path";

import {
  BASELINE_NAMES,
  contractProblems,
  NUMBER_WORDS,
  plainInput,
  RESET_SCENARIOS,
  resetValues,
  SPEC,
} from "./contract.ts";
import { decode, flat, headingSlugs, links, scenarioRows } from "./markdown.ts";
import type { Repo, Report, Row } from "./types.ts";

const problemIf = (condition: boolean, problem: string): string[] => (condition ? [problem] : []);

/** Authored Markdown: generated OpenSpec skills are excluded (see .gitattributes). */
export const authoredMarkdown = (repo: Repo): string[] =>
  repo.files.filter((file) => file.endsWith(".md") && !file.startsWith(".agents/skills/"));

const baselineScenarioProblems = (rows: Row[]): string[] => {
  const names = rows.map((row) => row.name);
  const header = problemIf(
    names.join("|") !== BASELINE_NAMES.join("|"),
    `${SPEC}: scenarios ${JSON.stringify(names)}, expected ${JSON.stringify(BASELINE_NAMES)}`,
  );
  const invalid = rows.flatMap((row) =>
    plainInput(row.input) === undefined
      ? [`${SPEC}: «${row.name}» input is not «amount ₽; rate%; N месяцев»`]
      : [],
  );
  return [...header, ...invalid];
};

const baselineStateProblems = (repo: Repo): string[] => {
  const spec = repo.read(SPEC);
  const open = spec.split(/^## Открытые вопросы$/m)[1] ?? "";
  const transfer = repo.read("transfer.md");
  return [
    ...problemIf(
      !open.includes("предыдущим успешным результатом"),
      `${SPEC}: the open question about the previous result is missing`,
    ),
    ...problemIf(/сброс/i.test(spec), `${SPEC}: contains the reset that learners add in step 2`),
    ...problemIf(spec.includes("очищается"), `${SPEC}: contains the step 1 rule that learners add`),
    ...problemIf(
      repo.files.some((file) => file.startsWith("intents/")),
      "intents/: learner work is committed to the kit",
    ),
    ...problemIf(
      !transfer.includes("<40 символов из git rev-parse origin/main>") ||
        /\b[0-9a-f]{40}\b/.test(transfer),
      "transfer.md: the baseline SHA must stay a placeholder for the learner",
    ),
  ];
};

const hasPhrase = (repo: Repo, file: string, phrase: string): boolean =>
  flat(repo.read(file)).toLowerCase().includes(flat(phrase).toLowerCase());

const README_FILE = "README.md";
const REQUEST_FILE = "review/request.md";
const PULL_REQUEST_TEMPLATE = ".github/pull_request_template.md";
const AI_REQUEST_FILE = "ai/request.md";

const RESET_FILES = [
  README_FILE,
  "request-and-answers.md",
  "examples/clear-calculation-result.md",
  REQUEST_FILE,
  PULL_REQUEST_TEMPLATE,
  AI_REQUEST_FILE,
];

const missingResetValues = (repo: Repo, file: string, reset: string[]): string[] =>
  reset
    .filter((value) => !hasPhrase(repo, file, value))
    .map((value) => `${file}: reset value «${value}» is missing`);

const resetValueProblems = (repo: Repo, rows: Row[]): string[] => {
  const reset = resetValues(rows);
  const values = RESET_FILES.flatMap((file) => missingResetValues(repo, file, reset));
  const scenarios = RESET_SCENARIOS.flatMap(([name]) =>
    hasPhrase(repo, README_FILE, name)
      ? []
      : [`${README_FILE}: reset scenario «${name}» is not named`],
  );
  return [...values, ...scenarios];
};

const REPEAT_RESET =
  "Повторный сброс не меняет состояние, не запускает расчёт и не показывает ошибку";
const REPEAT_FILES = [
  README_FILE,
  "AGENTS.md",
  REQUEST_FILE,
  PULL_REQUEST_TEMPLATE,
  AI_REQUEST_FILE,
];

const repeatResetProblems = (repo: Repo): string[] =>
  REPEAT_FILES.filter((file) => !hasPhrase(repo, file, REPEAT_RESET)).map(
    (file) => `${file}: «${REPEAT_RESET}» is missing`,
  );

const numberWord = (value: number): string => NUMBER_WORDS[value] ?? String(value);

const scenarioCountChecks = (): [file: string, phrase: string][] => {
  const step1 = BASELINE_NAMES.length + 1;
  const step2 = step1 + RESET_SCENARIOS.length;
  const base = numberWord(BASELINE_NAMES.length);
  const first = numberWord(step1);
  const reset = numberWord(RESET_SCENARIOS.length);
  const all = numberWord(step2);
  return [
    [README_FILE, `${base} исходных сценария`],
    [README_FILE, `${first} сценариев шага 1`],
    ["transfer.md", `ровно ${first} сценариев`],
    [REQUEST_FILE, `${first} сценариев шага 1`],
    [PULL_REQUEST_TEMPLATE, `${first} сценариев шага 1`],
    [REQUEST_FILE, `${reset} новых сценария`],
    ["AGENTS.md", `${reset} сценария сброса`],
    [README_FILE, `${all} сценариев`],
    [REQUEST_FILE, `${all} сценариев`],
    [PULL_REQUEST_TEMPLATE, `${all} сценариев`],
    [AI_REQUEST_FILE, `${all} сценариев`],
  ];
};

const scenarioCountProblems = (repo: Repo): string[] =>
  scenarioCountChecks()
    .filter(([file, phrase]) => !hasPhrase(repo, file, phrase))
    .map(([file, phrase]) => `${file}: «${phrase}» is missing`);

const APPROVAL = /одобрени[ея] не заменя|не заменяет человеческое одобрение/i;
const APPROVAL_FILES = [README_FILE, "AGENTS.md", REQUEST_FILE, AI_REQUEST_FILE];

const humanApprovalProblems = (repo: Repo): string[] =>
  APPROVAL_FILES.filter((file) => !APPROVAL.test(flat(repo.read(file)))).map(
    (file) => `${file}: the rule that automation does not replace approval is missing`,
  );

const OLD_LABEL = /(?<![\p{L}\d])R[1-4](?![\p{L}\d])/gu;

const oldStepLabelProblems = (repo: Repo): string[] =>
  authoredMarkdown(repo).flatMap((file) =>
    [...new Set(repo.read(file).match(OLD_LABEL) ?? [])].map(
      (label) => `${file}: the old step label «${label}», write «шаг N»`,
    ),
  );

const isExternalTarget = (target: string): boolean => /^[a-z][a-z\d+.-]*:/i.test(target);

type DecodedLink =
  | { readonly ok: false }
  | { readonly ok: true; readonly path: string; readonly anchor: string | undefined };

const splitLink = (target: string): DecodedLink => {
  const [rawPath = "", rawAnchor] = target.split("#");
  const path = decode(rawPath);
  const anchor = rawAnchor === undefined ? undefined : decode(rawAnchor);
  if (path === undefined || (anchor === undefined && rawAnchor !== undefined)) return { ok: false };
  return { ok: true, path, anchor };
};

interface LinkContext {
  readonly repo: Repo;
  readonly file: string;
  readonly target: string;
}

const resolvedLinkPath = (file: string, path: string): string =>
  path
    ? normalize(join(dirname(file), path))
        .split(sep)
        .join("/")
    : file;

const exists = (repo: Repo, path: string): boolean =>
  repo.files.includes(path) || repo.files.some((file) => file.startsWith(`${path}/`));

const anchorProblem = (
  context: LinkContext,
  resolved: string,
  anchor: string | undefined,
): string[] => {
  if (anchor === undefined || anchor === "") return [];
  if (!resolved.endsWith(".md")) return [];
  if (headingSlugs(context.repo.read(resolved)).has(anchor)) return [];
  return [`${context.file}: ${context.target} → no heading #${anchor} in ${resolved}`];
};

const linkProblems = (context: LinkContext): string[] => {
  if (isExternalTarget(context.target)) return [];
  const decoded = splitLink(context.target);
  if (!decoded.ok) return [`${context.file}: ${context.target} has a malformed %-escape`];
  const resolved = resolvedLinkPath(context.file, decoded.path);
  if (resolved.startsWith("..") || !exists(context.repo, resolved))
    return [`${context.file}: ${context.target} → ${resolved} does not exist`];
  return anchorProblem(context, resolved, decoded.anchor);
};

const localLinkProblems = (repo: Repo): string[] =>
  authoredMarkdown(repo).flatMap((file) =>
    links(repo.read(file)).flatMap((target) => linkProblems({ repo, file, target })),
  );

export function checkContent(repo: Repo): Report {
  const rows = scenarioRows(repo.read(SPEC));
  return new Map<string, string[]>([
    ["baseline-scenarios", baselineScenarioProblems(rows)],
    ["payments", contractProblems(rows).map((problem) => `${SPEC}: ${problem}`)],
    ["baseline-state", baselineStateProblems(repo)],
    ["reset-values", resetValueProblems(repo, rows)],
    ["repeat-reset", repeatResetProblems(repo)],
    ["scenario-counts", scenarioCountProblems(repo)],
    ["human-approval", humanApprovalProblems(repo)],
    ["old-step-labels", oldStepLabelProblems(repo)],
    ["local-links", localLinkProblems(repo)],
  ]);
}
