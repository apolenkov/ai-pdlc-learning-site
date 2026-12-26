import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import routeSteps from '../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { withoutComments } from '../../lib/html-text.ts';
import { guideContent } from '../guide-content.ts';

/*
 * Rule engine: a numbered step is named in guillemets, and the word "step" takes the case required
 * by the preposition before it (OWNER-1658, 16.10 16:59): from/off/to/for/after → genitive "of
 * step N", in/on/at → prepositional "at step N", toward/by → dative "to step N",
 * before/above/behind/between/under → instrumental "by step N", without a preposition → nominative
 * "step N"; ranges are plural ("steps 1–3"), and a verb right after the quote is preceded by a
 * comma. learner-guide-step-references.test.ts owns the runs, floors and negative controls; this
 * module owns the tables and checker. Route numbers, registered titles, the retired `C\d` codes
 * and the exhaustive "N · Name" navigation contract stay in learner-guide-route-labels.test.ts.
 */

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const DECIMAL_RADIX = 10;
const HEX_RADIX = 16;

const entityValue = (match: string): string => {
  const hex = /^&#x([\da-f]+);/iu.exec(match);
  if (hex) return String.fromCodePoint(Number.parseInt(hex[1] ?? '', HEX_RADIX));
  const decimal = /^&#(\d+);/u.exec(match);
  if (decimal) return String.fromCodePoint(Number.parseInt(decimal[1] ?? '', DECIMAL_RADIX));
  return ENTITIES[match.slice(1, -1).toLowerCase()] ?? '';
};

const normalize = (value: string): string =>
  value
    .replace(/&(nbsp|amp|lt|gt|quot|apos);|&#(\d+);|&#x([\da-f]+);/giu, entityValue)
    // NBSP is the trap: the guides use it between words, an unnormalized scan finds nothing.
    .replace(/[\u00a0\u202f]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

export const visibleText = (html: string): string =>
  normalize(
    withoutComments(html)
      // The "Steps" heading stands above the numbered list and does not govern its first number.
      .replace(/<h2>Шаги<\/h2>/gu, ' ')
      .replace(/<(svg|code|pre|script|style|head)\b[^>]*>[^]*?<\/\1>/giu, ' ')
      .split(/(<[^>]*>)/gu)
      .map((part) => (part.startsWith('<') ? ' ' : part))
      .join(''),
  );

/*
 * Navigation keeps "N · Name" (Q-0030) in the route strip, position rail, catalog menu and page
 * header; prose quotes the step name instead.
 */
export const proseText = (html: string): string =>
  visibleText(
    html
      .replace(/<nav\b[^>]*>[^]*?<\/nav>|<h1\b[^>]*>[^]*?<\/h1>/giu, ' ')
      .replace(/<span class="route-kind">[^]*?<\/span>/gu, ' '),
  );

/** Figure text is reader-facing too, but visibleText drops whole <svg> blocks: every
    <desc>/<text>/<title> node is checked on its own, so a word standing before a reference
    inside the same node really governs it. A scheme is one of the twelve places the owner
    read, and a broken case there must not slip through. */
export const svgNodes = (html: string): string[] =>
  [...html.matchAll(/<svg\b[^>]*>[^]*?<\/svg>/giu)].flatMap((svg) =>
    [...svg[0].matchAll(/<(desc|text|title)\b[^>]*>([^]*?)<\/\1>/giu)].map((node) =>
      normalize((node[2] ?? '').replace(/<[^>]*>/gu, ' ')),
    ),
  );

/** Every form of "step" that can carry a number: singular and plural, five cases. */
export const STEP_FORMS = 'шаг шага шагу шагом шаге шаги шагов шагам шагами шагах'.split(' ');

/**
 * Preposition → the forms it governs. "with/from" governs the genitive ("start from step 1") and
 * the instrumental ("the rules are agreed with step 3"); "in/on/to" also take the accusative of
 * direction and object ("transfer into step 5", "link to step 5").
 */
const GENITIVE = 'из от до для после у без около кроме вместо вне внутри'.split(' ');
const PREPOSITIONAL = ['в', 'во', 'на', 'о', 'об', 'обо', 'при'];
const DATIVE = ['к', 'ко', 'по'];
const INSTRUMENTAL = ['перед', 'передо', 'над', 'за', 'между', 'под', 'подо'];
export const PREPOSITION_FORMS: Record<string, readonly string[]> = {
  ...Object.fromEntries(GENITIVE.map((word) => [word, ['шага', 'шагов']])),
  ...Object.fromEntries(PREPOSITIONAL.map((word) => [word, ['шаге', 'шагах', 'шаг']])),
  ...Object.fromEntries(DATIVE.map((word) => [word, ['шагу', 'шагам']])),
  ...Object.fromEntries(INSTRUMENTAL.map((word) => [word, ['шагом', 'шагами']])),
  с: ['шага', 'шагов', 'шагом'],
  со: ['шага', 'шагов', 'шагом'],
};

/*
 * Words that take a step reference in the genitive ("scenarios of step 2", "result of step 2").
 * The list is explicit and taken from the course text. It is enforced only inside a figure node:
 * there the text is one contiguous fragment, while in the flattened page a word can belong to a
 * neighboring element (a route label ending in "requirements change" sits right before a
 * nominative reference in the next span, a table cell does the same), so the page text is left
 * unjudged there — that is the M11 boundary the verifier reported.
 */
const GENITIVE_GOVERNORS = new Set(
  (
    'diff sha базах базу базы блока вашего версии версию версия ветви ветвь ветка ветке ветки ветку ' +
    'вход входа входом выполнения документ документы достаточно ждёт задача задаче задачи задачу ' +
    'запрос запроса изменение изменения инструкции историю история итоговый картина комплект копию ' +
    'копия лимит маршрут метарепозиторий образца образце образцом основа основу папке планирования ' +
    'порядком порядку правил правило правки практика практике практику проверки продолжении работа ' +
    'работой работы раздел разделы результат результата результатом репозиторий своего сдачу слияние ' +
    'спецификация ссылку сценариев сценарии сценарий требований требования условию цель цикл циклу частью'
  ).split(' '),
);

/**
 * Without a preposition the reference is nominative ("step 2 'Name'") or genitive when a noun
 * governs it ("branch of step 1"); a range ("of steps 1–3", "steps 1–7") is always plural.
 */
export const BARE_FORMS: readonly string[] = ['шаг', 'шага', 'шаги', 'шагов'];
const RANGE_FORMS: readonly string[] = ['шаги', 'шагов', 'шагам', 'шагах', 'шагами'];
const EN_DASH = '\u2013';

/*
 * An explicit verb list: guessing endings would flag nouns ("in credit", "children"). The
 * imperative suffix -ite/-yte is unambiguous and is applied on top of the list.
 */
const VERBS = new Set(
  (
    'пришли пришёл пришла знаете умеете есть нет начали увидели выбрана готово нужно работали ' +
    'сделали выполнили проверяли удалили забыли используете хотите продолжайте выберите проверьте ' +
    'получите передайте откройте сохраните создайте нажмите убедитесь сверьте зафиксируйте ' +
    'перенесите добавьте удалите вернитесь перейдите начните сделайте посмотрите прочитайте ' +
    'заполните назначьте отправьте сравните подготовьте обсудите оставьте примите скопируйте ' +
    'восстановите подтвердите запишите проследите назовите отделите повторите работайте ' +
    'проверяйте переходите скажите напишите включите отметьте установите исправьте замените дополните'
  ).split(' '),
);
const isVerb = (word: string): boolean =>
  VERBS.has(word.toLowerCase()) || /(?:йте|ьте)$/u.test(word);
// JavaScript \b does not recognize Cyrillic letters as word characters (see
// learner-guide-route-labels.test.ts), so the conditional opener uses a letter lookahead.
const CONDITIONAL = /^(?:Если|Когда|Раз|Коли|Коль)(?![\p{L}])/u;

const names: Record<string, { title: string; short: string; file: string }> = courseNames.guides;

/** Step titles by number: registered course steps (both courses) and the internal steps of
    every guide, numbered by their position on the page. */
const namesByNumber = new Map<string, Set<string>>();
const registerName = (number: string, title: string): void => {
  if (!number.trim()) return;
  const titles = namesByNumber.get(number) ?? new Set<string>();
  titles.add(normalize(title));
  namesByNumber.set(number, titles);
};
for (const step of routeSteps) registerName(step.number, step.title);
for (const guide of Object.values(guideContent.stages))
  guide.steps.forEach((step, index) => {
    registerName(String(index + 1), step.title);
  });

const courseStepTitles = new Set(routeSteps.map((step) => normalize(step.title)));
const internalStepTitles = new Map(
  Object.entries(guideContent.stages).map(([id, guide]) => [
    id,
    new Set(guide.steps.map((step) => normalize(step.title))),
  ]),
);
const guideByTitle = new Map<string, string>();
for (const [id, guide] of Object.entries(names)) {
  guideByTitle.set(normalize(guide.title), id);
  guideByTitle.set(normalize(guide.short), id);
}

const STEP_REFERENCE =
  /(?<![\p{L}])([Шш]аг(?:а|е|у|ом|и|ов|ам|ах|ами)?)\s+(\d+[аб]?)(?:\s*([–—-])\s*(\d+[аб]?))?(?:\s*«([^»\n]{1,90})»)?/gu;

interface StepReference {
  text: string;
  form: string;
  number: string;
  separator: string | null;
  name: string | null;
  index: number;
  quoteStart: number;
  end: number;
}

export const stepReferences = (text: string): StepReference[] =>
  [...text.matchAll(STEP_REFERENCE)].map((match) => ({
    text: match[0],
    form: (match[1] ?? '').toLowerCase(),
    number: match[2] ?? '',
    separator: match[3] ?? null,
    name: match[5] ?? null,
    index: match.index,
    quoteStart: match[5] === undefined ? -1 : match.index + match[0].indexOf('«'),
    end: match.index + match[0].length,
  }));

/**
 * A comma-separated list of step references continues the case of its head: "as at step 5 'Product
 * context', step 2" keeps the prepositional form of "step".
 */
const REFERENCE_CHAIN =
  /(?:[Шш]аг(?:а|е|у|ом|и|ов|ам|ах|ами)?\s+\d+[аб]?(?:\s*[–—-]\s*\d+[аб]?)?(?:\s*«[^»]+»)?\s*,\s*)+$/u;

export interface CaseContext {
  preposition: string | null;
  governor: string | null;
  standalone: boolean;
}

const MAX_CONTEXT_HOPS = 4;
const CONTEXT_WINDOW_CHARS = 200;

const standaloneContext = (): CaseContext => ({
  preposition: null,
  governor: null,
  standalone: true,
});

const contextOf = (candidate: string): CaseContext => ({
  preposition: PREPOSITION_FORMS[candidate] ? candidate : null,
  governor: GENITIVE_GOVERNORS.has(candidate) ? candidate : null,
  standalone: false,
});

/** The last word of the window governs the case, unless the window ends after punctuation. */
const contextWord = (before: string): CaseContext | null => {
  const word = /([\p{L}]+)\s*$/u.exec(before);
  return word === null ? null : contextOf((word[1] ?? '').toLowerCase());
};

/** The word directly before the reference decides its case: a preposition is checked against
    the table, a genitive governor against the genitive, any other adjacent word governs the
    case itself, and after punctuation the reference stands alone — then it is nominative. */
export const caseContext = (text: string, index: number): CaseContext => {
  let cursor = index;
  for (let hops = 0; hops < MAX_CONTEXT_HOPS; hops += 1) {
    const before = text.slice(Math.max(0, cursor - CONTEXT_WINDOW_CHARS), cursor);
    const chain = REFERENCE_CHAIN.exec(before);
    if (chain === null) return contextWord(before) ?? standaloneContext();
    cursor -= chain[0].length;
  }
  return standaloneContext();
};

const sentenceStart = (text: string, index: number): number =>
  ['. ', '! ', '? ', '; ', ': ', '\n'].reduce(
    (start, boundary) => Math.max(start, text.lastIndexOf(boundary, index)),
    0,
  );

const ATTRIBUTION = /(?:в\s+)?(?:гайд[еу]|урок[еу]?|подготовк[еи]|подготовка|гайд)\s*«([^»]+)»/giu;
const ATTRIBUTION_WINDOW_CHARS = 90;

/** The guide a reference is attributed to ("… in the guide 'Markdown, Git, GitLab'"). */
const attributedGuide = (text: string, reference: StepReference): string | null => {
  const forward = text.slice(reference.end, reference.end + ATTRIBUTION_WINDOW_CHARS);
  const sentenceEnd = forward.search(/[.!?](?:\s|$)/u);
  const window = sentenceEnd < 0 ? forward : forward.slice(0, sentenceEnd);
  const ahead = [...window.matchAll(ATTRIBUTION)][0];
  if (ahead) return ahead[1] ?? null;
  const start = Math.max(
    sentenceStart(text, reference.index) + 1,
    reference.index - ATTRIBUTION_WINDOW_CHARS,
  );
  return [...text.slice(start, reference.index).matchAll(ATTRIBUTION)].at(-1)?.[1] ?? null;
};

/** An internal step name must belong to the guide the sentence attributes it to. */
const attributionProblems = (text: string, reference: StepReference, source: string): string[] => {
  const name = reference.name;
  if (name === null) return [];
  if (courseStepTitles.has(normalize(name))) return [];
  const guideTitle = attributedGuide(text, reference);
  if (guideTitle === null) return [];
  const guideId = guideByTitle.get(normalize(guideTitle));
  if (guideId === undefined || internalStepTitles.get(guideId)?.has(normalize(name))) return [];
  return [`${source}: guide: «${reference.text}» — «${name}» is not a step of «${guideTitle}»`];
};

/** A registered step name right after the number is the unquoted form the owner rejects: the
    name must be registered for that very number, so a padded internal number or a title of
    another step is not mistaken for the name of this reference. */
const unquotedName = (text: string, reference: StepReference): string | null => {
  if (reference.name || reference.separator) return null;
  const following = text.slice(reference.end).replace(/^\s+/u, '');
  return (
    [...(namesByNumber.get(reference.number) ?? [])].find(
      (title) =>
        following.startsWith(title) &&
        !/[\p{L}]/u.test(following.slice(title.length, title.length + 1)),
    ) ?? null
  );
};

/**
 * A conditional clause that already has its predicate must close with a comma before the verb of
 * the main clause ("If you came from step 2 'Name', continue…").
 */
const commaProblems = (text: string, reference: StepReference, source: string): string[] => {
  const start = sentenceStart(text, reference.index) + 1;
  const clause = text.slice(
    start,
    reference.quoteStart >= 0 ? reference.quoteStart : reference.index,
  );
  if (!CONDITIONAL.test(clause.trimStart())) return [];
  const after = /^\s*([\p{L}]+)/u.exec(text.slice(reference.end))?.[1];
  if (!after || !isVerb(after)) return [];
  if (![...clause.matchAll(/[\p{L}]+/gu)].some((word) => isVerb(word[0]))) return [];
  return [`${source}: comma: «${reference.text}» — a verb after the quote is preceded by a comma`];
};

export interface CheckerOptions {
  navigationForm?: boolean;
  genitiveGovernors?: boolean;
}

/** The forms the words before the reference govern, or null when nothing governs the case. */
const expectedForms = (
  context: CaseContext,
  genitiveGovernors: boolean,
): readonly string[] | undefined => {
  if (context.preposition) return PREPOSITION_FORMS[context.preposition];
  if (context.standalone) return BARE_FORMS;
  if (context.governor && genitiveGovernors) return ['шага', 'шагов'];
  return undefined;
};

interface CaseCheck {
  text: string;
  reference: StepReference;
  source: string;
  options: CheckerOptions;
}

const caseProblems = ({ text, reference, source, options }: CaseCheck): string[] => {
  const context = caseContext(text, reference.index);
  const expected = expectedForms(context, Boolean(options.genitiveGovernors));
  if (!expected || expected.includes(reference.form)) return [];
  const governor = context.preposition ?? context.governor ?? 'standalone';
  return [`${source}: case: «${reference.text}» — «${governor}» requires ${expected.join(' / ')}`];
};

const rangeProblems = (reference: StepReference, separator: string, source: string): string[] => {
  const problems: string[] = [];
  if (!RANGE_FORMS.includes(reference.form))
    problems.push(
      `${source}: range: «${reference.text}» — a range uses plural forms (${RANGE_FORMS.join(' / ')})`,
    );
  if (separator !== EN_DASH)
    problems.push(`${source}: range: «${reference.text}» — a range uses the en dash`);
  if (reference.name)
    problems.push(`${source}: range: «${reference.text}» — a range is not named by one step title`);
  return problems;
};

const namedProblems = (text: string, reference: StepReference, source: string): string[] => {
  const name = reference.name;
  if (name === null) return [];
  if (!namesByNumber.get(reference.number)?.has(normalize(name)))
    return [
      `${source}: name: «${reference.text}» — «${name}» is not the name of step ${reference.number}`,
    ];
  return [
    ...attributionProblems(text, reference, source),
    ...commaProblems(text, reference, source),
  ];
};

/** The "N · name" form belongs to the route strip, not to prose. */
const navigationProblems = (text: string, source: string): string[] =>
  [...text.matchAll(/(?<![\p{L}])[Шш]аг(?:а|е|у|ом|и|ов|ам|ах|ами)?\s+\d+[аб]?\s*·/gu)].map(
    (match) => `${source}: navigation: «${match[0]}» — the "N · name" form is navigation-only`,
  );

interface ProseCheck {
  text: string;
  source: string;
  options: CheckerOptions;
}

/** All problems of one reference: case, unquoted name, range and registered name. */
const referenceProblems = (check: ProseCheck, reference: StepReference): string[] => {
  const unquoted = unquotedName(check.text, reference);
  return [
    ...caseProblems({ ...check, reference }),
    ...(unquoted
      ? [
          `${check.source}: quote: «${reference.text}» + «${unquoted}» — a step name follows the number without «ёлочки»`,
        ]
      : []),
    ...(reference.separator ? rangeProblems(reference, reference.separator, check.source) : []),
    ...(reference.name ? namedProblems(check.text, reference, check.source) : []),
  ];
};

export const stepReferenceProblems = (
  text: string,
  source: string,
  options: CheckerOptions = {},
): string[] => {
  const check: ProseCheck = { text, source, options };
  const problems = stepReferences(text).flatMap((reference) => referenceProblems(check, reference));
  return options.navigationForm ? [...problems, ...navigationProblems(text, source)] : problems;
};
