// One build-time rule for the next-step link on examples, references and the
// last maturity map: the first route step that already links to the page wins.
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

import routeSteps from '../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { routeLabel } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { routeStepLabelFor } from '../../../docs/pages/sdlc-development/route-strip/locale.ts';
import { examplePagePath } from './example-pages.ts';
import { EXAMPLE_MARKDOWN, guideContent } from '../../guides/guide-content.ts';
import { hebrewSharedDictionary } from '../../i18n/hebrew/catalogs.ts';
import { findTranslation, type TranslationDictionary } from '../../i18n/core.ts';
import { loadEnglishDictionary } from '../../i18n/html.ts';
import { escapeHtml } from '../navigation/site-navigation-contract.ts';

const ROOT = posix.normalize(posix.join(posix.dirname(fileURLToPath(import.meta.url)), '../../..'));

const REFERENCE_PAGE_PATHS = [
  'corporate-resources.html',
  'glossary.html',
  'harness-levels.html',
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
type LabelledStep = { number: string; title: string; group?: string; course?: string };
type GuideLink = { page: string; source: string };
type Dictionaries = { en: TranslationDictionary; he: TranslationDictionary };
type NavigationLabels = Record<Locale, { back: string; aria: string; map: string; next: string }>;

type NextStepLink = {
  page: string;
  /** Route step that links to the page, or null when the map is the destination. */
  referrer: string | null;
  href: string;
  labels: Record<Locale, string>;
};

export type NextStepPlan = ReadonlyMap<string, NextStepLink>;
export type BuildEntry = { path: string; content: string } | { path: string; from: string };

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

/** Every page link a guide page renders from its stage, preparation card and source list. */
const linksOfGuide = (id: string, stages: ReadonlyMap<string, unknown>): GuideLink[] => {
  const links: GuideLink[] = [];
  const stack: { value: unknown; key: string; source: string }[] = [];
  const stage = stages.get(id);
  if (stage !== undefined) stack.push({ value: stage, key: '', source: `${id}.stage` });
  const roots: [string, unknown, string][] = [
    ['prerequisites', valueFor(guideContent.prerequisites, id), `${id}.prerequisites`],
    ['accessPreparation', valueFor(guideContent.accessPreparation, id), `${id}.accessPreparation`],
    ['guideReferences', valueFor(guideContent.guideReferences, id), `${id}.guideReferences`],
  ];
  for (const [key, value, source] of roots)
    if (value !== undefined) stack.push({ value, key, source });
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) continue;
    const { value, key, source } = item;
    if (typeof value === 'string') {
      if (key === 'href') addLink(value, source, links);
      collectFromString(value, source, links);
      continue;
    }
    if (Array.isArray(value)) {
      // A [label, href] pair gives its link here; links inside its texts are read below.
      if (isTupleList(value))
        for (const tuple of value)
          if (Array.isArray(tuple) && typeof tuple[1] === 'string')
            addLink(tuple[1], source, links);
      for (const [index, child] of value.entries())
        stack.push({ value: child, key: String(index), source: `${source}[${index}]` });
      continue;
    }
    if (typeof value !== 'object' || value === null) continue;
    for (const [keyName, child] of Object.entries(value))
      stack.push({ value: child, key: keyName, source: `${source}.${keyName}` });
  }
  return links;
};

const required = (dictionary: TranslationDictionary, key: string): string => {
  const value = findTranslation(key, dictionary);
  if (value === undefined) throw new Error(`Missing translation for ${JSON.stringify(key)}`);
  return value;
};

const dictionariesFor = (root: string): Dictionaries => ({
  en: loadEnglishDictionary(['shared-ui']),
  he: hebrewSharedDictionary(root),
});

const relativeHref = (fromPage: string, toPage: string): string => {
  const relative = posix.relative(posix.dirname(fromPage), toPage);
  return relative === '' ? './' : relative;
};

const rootPrefix = (pagePath: string): string => {
  const depth = pagePath.split('/').length - 1;
  return depth === 0 ? './' : '../'.repeat(depth);
};

const navigationLabels = ({ en, he }: Dictionaries): NavigationLabels => {
  const hebrewBack = required(he, '← К учебному маршруту');
  return {
    ru: {
      back: '← К учебному маршруту',
      aria: 'Переход между инструкциями',
      map: 'К карте PDLC →',
      next: 'Продолжить',
    },
    en: {
      back: required(en, '← К учебному маршруту'),
      aria: required(en, 'Переход между инструкциями'),
      map: required(en, 'К карте PDLC →'),
      next: required(en, 'Продолжить'),
    },
    he: {
      back: /^[←→]/u.test(hebrewBack) ? hebrewBack.replace(/^[←→]\s*/u, '→ ') : `→ ${hebrewBack}`,
      aria: required(he, 'Переход между инструкциями'),
      map: `${required(he, 'К карте PDLC')} ←`,
      next: required(he, 'Продолжить'),
    },
  };
};

const stepLabels = (
  step: LabelledStep,
  dictionaries: Dictionaries,
  labels: NavigationLabels,
): Record<Locale, string> => {
  const source = routeLabel(step);
  return {
    ru: `${labels.ru.next}: ${source} →`,
    en: `${labels.en.next}: ${routeStepLabelFor(step, 'en', false, dictionaries.en)} →`,
    he: `${labels.he.next}: ${required(dictionaries.he, source)} ←`,
  };
};

export const planNextSteps = (root: string = ROOT): NextStepPlan => {
  const stages = new Map<string, unknown>(Object.entries(guideContent.stages));
  const referrer = new Map<string, string>();
  for (const entry of routeEntries) {
    for (const link of linksOfGuide(entry.id, stages)) {
      if (!NEXT_STEP_PAGE_PATHS.includes(link.page) || referrer.has(link.page)) continue;
      referrer.set(link.page, entry.id);
    }
  }
  const dictionaries = dictionariesFor(root);
  const labels = navigationLabels(dictionaries);
  const plan = new Map<string, NextStepLink>();
  for (const page of NEXT_STEP_PAGE_PATHS) {
    const referrerId = referrer.get(page);
    const step = routeEntries.find((entry) => entry.id === referrerId);
    if (referrerId && step) {
      plan.set(page, {
        page,
        referrer: referrerId,
        href: relativeHref(page, `guides/${step.href}`),
        labels: stepLabels(step, dictionaries, labels),
      });
      continue;
    }
    plan.set(page, {
      page,
      referrer: null,
      href: `${relativeHref(page, 'index.html')}#sdlc`,
      labels: {
        ru: labels.ru.map,
        en: labels.en.map,
        he: labels.he.map,
      },
    });
  }
  return plan;
};

// A no-break space keeps the arrow on the line of the last word.
const keepArrow = (label: string): string => label.replace(/ (?=[←→]$)/u, '\u00a0');

const pageNavigation = (
  page: string,
  locale: Locale,
  next: NextStepLink,
  labels: NavigationLabels,
): string =>
  `<nav class="footer-nav" aria-label="${escapeHtml(labels[locale].aria)}"><a href="${escapeHtml(relativeHref(page, 'guides/index.html'))}">${escapeHtml(labels[locale].back)}</a><a id="next-stage" href="${escapeHtml(next.href)}">${escapeHtml(keepArrow(next.labels[locale]))}</a></nav>`;

const RETURN_FOOTER = /\s*<footer class="meta-footer">([\s\S]*?)<\/footer>/u;

/** The new block replaces a footer only when that footer is a single return link. */
const withoutReturnFooter = (html: string, page: string): string => {
  const footer = RETURN_FOOTER.exec(html);
  if (!footer) return html;
  if (!/^\s*<a [^>]*>[^<]*<\/a>\s*$/u.test(footer[1] ?? ''))
    throw new Error(`The footer of ${page} has more than a return link`);
  return html.replace(footer[0], '');
};

const addPageNavigation = (
  html: string,
  page: string,
  next: NextStepLink,
  locale: Locale,
  labels: NavigationLabels,
): string => {
  let content = withoutReturnFooter(html, page);
  if (!content.includes('next-step.css'))
    content = content.replace(
      '</head>',
      `  <link rel="stylesheet" href="${rootPrefix(page)}next-step.css">\n</head>`,
    );
  const end = content.lastIndexOf('</main>');
  if (end < 0) throw new Error(`No main element for next step: ${locale}/${page}`);
  const nav = pageNavigation(page, locale, next, labels);
  return `${content.slice(0, end)}  ${nav}\n${content.slice(end)}`;
};

/** Add the lesson footer block to each localized copy of every target page. */
export const addNextStepNavigation = (
  entries: readonly BuildEntry[],
  root: string = ROOT,
  {
    locales = ['ru', 'en', 'he'],
    localized = true,
  }: {
    locales?: readonly Locale[];
    localized?: boolean;
  } = {},
): BuildEntry[] => {
  const plan = planNextSteps(root);
  const labels = navigationLabels(dictionariesFor(root));
  const result = entries.slice();
  for (const next of plan.values()) {
    for (const locale of locales) {
      const path = localized ? `${locale}/${next.page}` : next.page;
      const index = result.findIndex((entry) => entry.path === path);
      const entry = index < 0 ? undefined : result[index];
      if (!entry) throw new Error(`Missing content page for next step: ${path}`);
      const content = 'content' in entry ? entry.content : readFileSync(entry.from, 'utf8');
      result[index] = {
        path,
        content: addPageNavigation(content, next.page, next, locale, labels),
      };
    }
  }
  return result;
};
