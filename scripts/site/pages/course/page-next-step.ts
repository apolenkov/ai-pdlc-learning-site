// One build-time rule for the next-step link on examples, references and the
// last maturity map: the first route step that already links to the page wins.
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

import routeSteps from '../../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { routeLabel } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import { EXAMPLE_MARKDOWN, guideContent } from '../../../guides/guide-content.ts';
import { findTranslation, type TranslationDictionary } from '../../../i18n/core.ts';
import { hebrewSharedDictionary } from '../../../i18n/hebrew/catalogs.ts';
import { COURSE_STAGES, PREPARATION } from '../../navigation/course-map/course-stages.ts';
import { escapeHtml } from '../../navigation/site-navigation-contract.ts';
import { isExample, withLessonPath } from '../examples/example-crumbs.ts';
import { examplePagePath } from '../examples/example-pages.ts';

const ROOT = posix.normalize(
  posix.join(posix.dirname(fileURLToPath(import.meta.url)), '../../../..'),
);

const REFERENCE_PAGE_PATHS = [
  'corporate-resources.html',
  'glossary.html',
  'harness-levels.html',
  'reading.html',
  'roles.html',
] as const;

const EXTRA_EXAMPLE_PAGES = [
  'examples/credit-calculator.html',
  'guides/examples/legacy-calculator/confluence-page.html',
] as const;

export const NEXT_STEP_PAGE_PATHS: readonly string[] = [
  ...new Set<string>([
    ...REFERENCE_PAGE_PATHS,
    ...EXAMPLE_MARKDOWN.map((name) => `guides/${examplePagePath(name)}`),
    ...EXTRA_EXAMPLE_PAGES,
  ]),
];

type Locale = 'ru' | 'en' | 'he';
interface LabelledStep {
  number: string;
  title: string;
  group?: string;
  course?: string;
}
interface GuideLink {
  page: string;
  source: string;
}
type NavigationLabels = Readonly<{
  back: string;
  aria: string;
  map: string;
  lesson: string;
  next: (step: LabelledStep) => string;
}>;

interface NextStepLink {
  page: string;
  /** Route step that links to the page, or null when the map is the destination. */
  referrer: string | null;
  href: string;
  step: LabelledStep | null;
}

export type NextStepPlan = ReadonlyMap<string, NextStepLink>;
export type BuildEntry = { path: string; content: string } | { path: string; from: string };

/** Lesson pages in the order a reader meets them: the stages of the course. */
const LESSON_ORDER = [PREPARATION, ...COURSE_STAGES].flatMap(({ lessons }) => lessons);

const routeEntries = routeSteps.map((entry) => ({
  id: entry.id,
  href: entry.href,
  number: entry.number,
  group: entry.group,
  title: entry.title,
  ...(typeof entry.course === 'string' ? { course: entry.course } : {}),
}));

const normalizeLink = (raw: string): string | null => {
  const value = raw.trim();
  if (!value || value.startsWith('#') || value.startsWith('//')) return null;
  if (/^[a-z][a-z\d+.-]*:/iu.test(value) || value.startsWith('/')) return null;
  const pathPart = value.split('#', 1)[0]?.split('?', 1)[0]?.trim() ?? '';
  if (!pathPart) return null;
  const normalized = posix.normalize(posix.join('guides', pathPart));
  return normalized === '..' || normalized.startsWith('../') ? null : normalized;
};

const exampleByMarkdown = new Map(
  EXAMPLE_MARKDOWN.map((name) => [`guides/${name}`, `guides/${examplePagePath(name)}`]),
);

const addLink = (raw: string, source: string, links: GuideLink[]): void => {
  const normalized = normalizeLink(raw);
  if (!normalized) return;
  links.push({ page: normalized, source });
  const alias = exampleByMarkdown.get(normalized);
  if (alias) links.push({ page: alias, source: `${source} (example source)` });
};

const collectFromString = (value: string, source: string, links: GuideLink[]): void => {
  for (const match of value.matchAll(/\bhref\s*=\s*(["'])(.*?)\1/giu))
    addLink(match[2] ?? '', source, links);
};

const isTupleList = (value: readonly unknown[]): boolean =>
  value.length > 0 &&
  value.every((item) => Array.isArray(item) && item.length >= 2 && typeof item[1] === 'string');

const valueFor = (record: object, id: string): unknown => {
  for (const [key, value] of Object.entries(record)) if (key === id) return value;
  return undefined;
};

interface PendingValue {
  value: unknown;
  key: string;
  source: string;
}
interface LinkWalk {
  readonly stack: PendingValue[];
  readonly links: GuideLink[];
}

const visitStringValue = (walk: LinkWalk, value: string, item: PendingValue): void => {
  if (item.key === 'href') addLink(value, item.source, walk.links);
  collectFromString(value, item.source, walk.links);
};

const pushTupleLinks = (walk: LinkWalk, value: readonly unknown[], source: string): void => {
  if (!isTupleList(value)) return;
  for (const tuple of value)
    if (Array.isArray(tuple) && typeof tuple[1] === 'string') addLink(tuple[1], source, walk.links);
};

const pushArrayChildren = (walk: LinkWalk, value: readonly unknown[], source: string): void => {
  for (const [index, child] of value.entries())
    walk.stack.push({ value: child, key: String(index), source: `${source}[${index}]` });
};

const pushObjectChildren = (walk: LinkWalk, value: object, source: string): void => {
  for (const [keyName, child] of Object.entries(value))
    walk.stack.push({ value: child, key: keyName, source: `${source}.${keyName}` });
};

const visitLinkValue = (walk: LinkWalk, item: PendingValue | undefined): void => {
  if (!item) return;
  if (typeof item.value === 'string') {
    visitStringValue(walk, item.value, item);
    return;
  }
  if (Array.isArray(item.value)) {
    pushTupleLinks(walk, item.value, item.source);
    pushArrayChildren(walk, item.value, item.source);
    return;
  }
  if (typeof item.value !== 'object' || item.value === null) return;
  pushObjectChildren(walk, item.value, item.source);
};

const initialGuideValues = (id: string, stages: ReadonlyMap<string, unknown>): PendingValue[] => {
  const stack: PendingValue[] = [];
  const stage = stages.get(id);
  if (stage !== undefined) stack.push({ value: stage, key: '', source: `${id}.stage` });
  const roots: PendingValue[] = [
    {
      key: 'prerequisites',
      value: valueFor(guideContent.prerequisites, id),
      source: `${id}.prerequisites`,
    },
    {
      key: 'accessPreparation',
      value: valueFor(guideContent.accessPreparation, id),
      source: `${id}.accessPreparation`,
    },
    {
      key: 'guideReferences',
      value: valueFor(guideContent.guideReferences, id),
      source: `${id}.guideReferences`,
    },
  ];
  for (const root of roots) if (root.value !== undefined) stack.push(root);
  return stack;
};

/** Every page link a guide page renders from its stage, preparation card and source list. */
const linksOfGuide = (id: string, stages: ReadonlyMap<string, unknown>): GuideLink[] => {
  const links: GuideLink[] = [];
  const stack = initialGuideValues(id, stages);
  const walk: LinkWalk = { stack, links };
  while (stack.length > 0) visitLinkValue(walk, stack.pop());
  return links;
};

const required = (dictionary: TranslationDictionary, key: string): string => {
  const value = findTranslation(key, dictionary);
  if (value === undefined) throw new Error(`Missing translation for ${JSON.stringify(key)}`);
  return value;
};

const relativeHref = (fromPage: string, toPage: string): string => {
  const relative = posix.relative(posix.dirname(fromPage), toPage);
  return relative === '' ? './' : relative;
};

const rootPrefix = (pagePath: string): string => {
  const depth = pagePath.split('/').length - 1;
  return depth === 0 ? './' : '../'.repeat(depth);
};

const BACK = '← Back to the learning path';
const ARIA = 'Moving between guides';
const NEXT = 'Continue';
const TO_LESSON = '← Back to the lesson';

/** Texts of this edition: English, or Russian when the build loads the module as the Russian edition. */
const sourceLabels = (): NavigationLabels => ({
  back: BACK,
  aria: ARIA,
  map: 'To the PDLC map →',
  lesson: TO_LESSON,
  next: (step) => `${NEXT}: ${routeLabel(step)} →`,
});

/** Hebrew arrows point the other way: the catalog has the words and the arrows are set here. */
const hebrewLabels = (dictionary: TranslationDictionary): NavigationLabels => ({
  back: `→ ${required(dictionary, BACK).replace(/^[←→]\s*/u, '')}`,
  aria: required(dictionary, ARIA),
  map: `${required(dictionary, 'Back to the PDLC map')} ←`,
  lesson: `→ ${required(dictionary, TO_LESSON).replace(/^[←→]\s*/u, '')}`,
  next: (step) => `${required(dictionary, NEXT)}: ${required(dictionary, routeLabel(step))} ←`,
});

export const navigationLabels = (locale: Locale, root: string = ROOT): NavigationLabels =>
  locale === 'he' ? hebrewLabels(hebrewSharedDictionary(root)) : sourceLabels();

/** What the next-step link of a page says. */
export const nextStepLabel = ({ page, step }: NextStepLink, labels: NavigationLabels): string => {
  if (!step) return labels.map;
  return isExample(page) ? labels.lesson : labels.next(step);
};

const recordReferrer = (referrer: Map<string, string>, page: string, id: string): void => {
  if (!NEXT_STEP_PAGE_PATHS.includes(page) || referrer.has(page)) return;
  referrer.set(page, id);
};

const firstReferrers = (): Map<string, string> => {
  const stages = new Map<string, unknown>(Object.entries(guideContent.stages));
  const referrer = new Map<string, string>();
  const inOrder = routeEntries.toSorted(
    (a, b) => LESSON_ORDER.indexOf(`guides/${a.href}`) - LESSON_ORDER.indexOf(`guides/${b.href}`),
  );
  for (const entry of inOrder) {
    for (const link of linksOfGuide(entry.id, stages))
      recordReferrer(referrer, link.page, entry.id);
  }
  return referrer;
};

const nextStepLinkOf = (page: string, referrer: ReadonlyMap<string, string>): NextStepLink => {
  const referrerId = referrer.get(page);
  const step = routeEntries.find((entry) => entry.id === referrerId);
  if (referrerId && step) {
    return {
      page,
      referrer: referrerId,
      href: relativeHref(page, `guides/${step.href}`),
      step,
    };
  }
  return {
    page,
    referrer: null,
    href: `${relativeHref(page, 'index.html')}#sdlc`,
    step: null,
  };
};

export const planNextSteps = (): NextStepPlan => {
  const referrer = firstReferrers();
  const plan = new Map<string, NextStepLink>();
  for (const page of NEXT_STEP_PAGE_PATHS) plan.set(page, nextStepLinkOf(page, referrer));
  return plan;
};

// A no-break space keeps the arrow on the line of the last word.
const keepArrow = (label: string): string => label.replace(/ (?=[←→]$)/u, '\u00a0');

const backLink = (page: string, next: NextStepLink, labels: NavigationLabels): string =>
  isExample(page) && next.step
    ? ''
    : `<a class="btn btn--link" href="${escapeHtml(relativeHref(page, 'guides/index.html'))}">${escapeHtml(labels.back)}</a>`;

const pageNavigation = (page: string, next: NextStepLink, labels: NavigationLabels): string =>
  `<nav class="footer-nav" aria-label="${escapeHtml(labels.aria)}">${backLink(page, next, labels)}<a class="btn btn--secondary" id="next-stage" href="${escapeHtml(next.href)}">${escapeHtml(keepArrow(nextStepLabel(next, labels)))}</a></nav>`;

const RETURN_FOOTER = /\s*<footer class="meta-footer">([\s\S]*?)<\/footer>/u;

/** The new block replaces a footer only when that footer is a single return link. */
const withoutReturnFooter = (html: string, page: string): string => {
  const footer = RETURN_FOOTER.exec(html);
  if (!footer) return html;
  if (!/^\s*<a [^>]*>[^<]*<\/a>\s*$/u.test(footer[1] ?? ''))
    throw new Error(`The footer of ${page} has more than a return link`);
  return html.replace(footer[0], '');
};

interface NextStepUpdate {
  readonly path: string;
  readonly page: string;
  readonly next: NextStepLink;
  readonly locale: Locale;
  readonly labels: NavigationLabels;
}

const addPageNavigation = (html: string, update: NextStepUpdate): string => {
  let content = withoutReturnFooter(html, update.page);
  if (!content.includes('next-step.css'))
    content = content.replace(
      '</head>',
      `  <link rel="stylesheet" href="${rootPrefix(update.page)}next-step.css">\n</head>`,
    );
  const end = content.lastIndexOf('</main>');
  if (end < 0) throw new Error(`No main element for next step: ${update.locale}/${update.page}`);
  const nav = pageNavigation(update.page, update.next, update.labels);
  return `${content.slice(0, end)}  ${nav}\n${content.slice(end)}`;
};

const updateNextStepPage = (
  result: readonly BuildEntry[],
  update: NextStepUpdate,
): BuildEntry[] => {
  const index = result.findIndex((entry) => entry.path === update.path);
  const entry = index < 0 ? undefined : result[index];
  if (!entry) throw new Error(`Missing content page for next step: ${update.path}`);
  const content = 'content' in entry ? entry.content : readFileSync(entry.from, 'utf8');
  const replaced = {
    path: update.path,
    content: addPageNavigation(
      withLessonPath(result, content, {
        path: update.path,
        page: update.page,
        lesson: update.next.step ? posix.basename(update.next.href) : undefined,
      }),
      update,
    ),
  };
  return result.map((item, at) => (at === index ? replaced : item));
};

interface LocaleUpdate {
  readonly root: string;
  readonly locale: Locale;
  readonly localized: boolean;
  readonly plan: NextStepPlan;
}

const addLocaleNavigation = (result: readonly BuildEntry[], update: LocaleUpdate): BuildEntry[] => {
  let nextResult: BuildEntry[] = [...result];
  const labels = navigationLabels(update.locale, update.root);
  for (const next of update.plan.values()) {
    const path = update.localized ? `${update.locale}/${next.page}` : next.page;
    nextResult = updateNextStepPage(nextResult, {
      path,
      page: next.page,
      next,
      locale: update.locale,
      labels,
    });
  }
  return nextResult;
};

/** Add the lesson footer block to each localized copy of every target page. */
export const addNextStepNavigation = (
  entries: readonly BuildEntry[],
  root: string = ROOT,
  {
    locales = ['en', 'he'],
    localized = true,
  }: {
    locales?: readonly Locale[];
    localized?: boolean;
  } = {},
): BuildEntry[] => {
  const plan = planNextSteps();
  return locales.reduce(
    (result, locale) => addLocaleNavigation(result, { root, locale, localized, plan }),
    entries.slice(),
  );
};
