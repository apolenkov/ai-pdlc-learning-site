import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { test } from 'node:test';

import routeSteps from '../../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { EXAMPLE_MARKDOWN } from '../../../guides/guide-content.ts';
import { importEnglishEdition } from '../../../i18n/edition/english.ts';
import { planLearningSite } from '../../build/build-learning-pages.ts';
import { pageOutputPaths } from '../../build/pages/pages-route-manifest.ts';
import { COURSE_STAGES, PREPARATION } from '../../navigation/course-map/course-stages.ts';
import { examplePagePath } from '../examples/example-pages.ts';
import * as russian from './page-next-step.ts';

const LOCALES = ['ru', 'en', 'he'] as const;
type Locale = (typeof LOCALES)[number];

const english = await importEnglishEdition<typeof russian>(
  new URL('./page-next-step.ts', import.meta.url).href,
);
const { NEXT_STEP_PAGE_PATHS, planNextSteps } = russian;
/** What the next-step link of a page says in one language; Hebrew is translated from English. */
const labelOf = (locale: Locale, page: string): string => {
  const edition = locale === 'ru' ? russian : english;
  const next = edition.planNextSteps().get(page);
  assert.ok(next, page);
  return edition.nextStepLabel(next, edition.navigationLabels(locale));
};

const entries = await planLearningSite();
const contentPages = [
  ...new Set([
    ...pageOutputPaths,
    ...EXAMPLE_MARKDOWN.map((name) => `guides/${examplePagePath(name)}`),
    'guides/examples/legacy-calculator/confluence-page.html',
  ]),
];

/** Service pages that keep only part of the two navigation checks, with the reason. */
const NAVIGATION_EXCEPTIONS = new Map<string, string>([
  [
    'index.html',
    'the PDLC map itself: returning to itself is not required, its course CTA is checked as the next step',
  ],
  [
    'analytics-process-sdd.html',
    'presentation deck: its Next button turns slides, not a course step; the return to the map is checked',
  ],
]);

interface Anchor {
  attrs: string;
  href: string;
  id: string;
  text: string;
}

const attrOf = (attrs: string, name: string): string =>
  new RegExp(`\\b${name}="([^"]*)"`, 'u').exec(attrs)?.[1] ?? '';

const cleanText = (html: string): string =>
  html
    .replace(/<[^>]*>/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

const anchorsIn = (html: string): Anchor[] =>
  [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gu)].map((match) => {
    const attrs = match[1] ?? '';
    return {
      attrs,
      href: attrOf(attrs, 'href'),
      id: attrOf(attrs, 'id'),
      text: cleanText(match[2] ?? ''),
    };
  });

const resolveLink = (entryPath: string, href: string): { path: string; fragment: string } => {
  const hashIndex = href.indexOf('#');
  const fragment = hashIndex < 0 ? '' : href.slice(hashIndex);
  const withoutHash = hashIndex < 0 ? href : href.slice(0, hashIndex);
  const rawPath = withoutHash.split('?', 1)[0] ?? '';
  let target = rawPath ? posix.normalize(posix.join(posix.dirname(entryPath), rawPath)) : entryPath;
  if (rawPath && (rawPath.endsWith('/') || !posix.extname(target)))
    target = posix.join(target, 'index.html');
  return { path: target, fragment };
};

const isReturnToMap = (entryPath: string, href: string): boolean => {
  const { path, fragment } = resolveLink(entryPath, href);
  const [locale = ''] = entryPath.split('/');
  if (path === `${locale}/guides/index.html` || path === `${locale}/guides/intent.html`)
    return true;
  return path === `${locale}/index.html` && fragment === '#sdlc';
};

const hasReturnToMap = (entryPath: string, html: string): boolean =>
  anchorsIn(html).some((anchor) => anchor.href && isReturnToMap(entryPath, anchor.href));

const hasFooterNext = (html: string): boolean => {
  const nav = /<nav class="footer-nav"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
  return (
    nav !== undefined &&
    anchorsIn(nav).some((anchor) => anchor.id === 'next-stage' && !!anchor.href)
  );
};

/** A maturity map leads to the lessons of its own stage: the other part of the switch. */
const hasLearningPart = (html: string, learning: string): boolean => {
  const nav = /<nav class="part-switch"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
  return nav !== undefined && anchorsIn(nav).some((anchor) => anchor.href === `./${learning}`);
};

const hasHeroStart = (html: string): boolean =>
  anchorsIn(html).some(
    (anchor) => !!anchor.href && /class="[^"]*\bhero-start\b/u.test(anchor.attrs),
  );

const hasMetaRouteNext = (html: string): boolean =>
  /<nav class="meta-route"[^>]*>[\s\S]*?<a\b[^>]*\brel="next"[^>]*>/u.test(html);

const stageTrack = (html: string): string =>
  /<ol class="route-track"[^>]*>([\s\S]*?)<\/ol>/u.exec(html)?.[1] ?? '';

/** On the first page the map itself is the next step: each of the seven stages opens something. */
const everyStageOpens = (html: string): boolean => {
  const stages = stageTrack(html).split('<li ').slice(1, 8);
  return stages.length === 7 && stages.every((stage) => anchorsIn(stage).some((link) => link.href));
};

/** Course pages that open their first lesson with the button of the first screen. */
const COURSE_STARTS = new Set(['guides/index.html', 'guides/intent.html', PREPARATION.learning]);

const hasNextStep = (page: string, html: string): boolean => {
  if (hasFooterNext(html)) return true;
  if (hasMetaRouteNext(html)) return true;
  if (page === 'index.html') return everyStageOpens(html);
  if (COURSE_STARTS.has(page)) return hasHeroStart(html);
  const stage = COURSE_STAGES.find(({ levels }) => levels === page);
  return stage !== undefined && hasLearningPart(html, stage.learning);
};

const assertPageNavigation = (locale: Locale, page: string, html: string): void => {
  const exception = NAVIGATION_EXCEPTIONS.get(page);
  const entryPath = `${locale}/${page}`;
  if (page !== 'index.html')
    assert.ok(hasReturnToMap(entryPath, html), `${entryPath}: return to the map is missing`);
  if (page === 'analytics-process-sdd.html') {
    assert.ok(exception, 'every next-step exception has an explicit reason');
    return;
  }
  assert.ok(hasNextStep(page, html), `${entryPath}: next step is missing`);
};

const contentHtml = (path: string): string => {
  const entry = entries.find((item) => item.path === path);
  assert.ok(entry && 'content' in entry, `built content for ${path}`);
  return entry.content;
};

const STAGE_NAME = /<h3><a class="stage__title" href="([^"]+)">([\s\S]*?)<\/a><\/h3>/gu;

/** The name of a stage opens its lessons, like the link below it, so it is no second entry. */
const withoutStageNames = (main: string, at: string): string => {
  const names = [...main.matchAll(STAGE_NAME)].map(([, href]) => href);
  const lessons = [...main.matchAll(/<p class="stage__links"><a href="([^"]+)"/gu)].map(
    ([, href]) => href,
  );
  assert.equal(names.length, 7, `${at}: seven names are links`);
  assert.deepEqual(names, lessons, `${at}: a name opens the lessons of its stage`);
  return main.replace(STAGE_NAME, '<h3>$2</h3>');
};

const normalized = (value: string): string => value.replace(/\s+/gu, ' ').trim();

await test('every content page on three languages has a map return and a next step', () => {
  assert.equal(contentPages.length, 51, 'the public content inventory has 51 pages');
  assert.equal(NEXT_STEP_PAGE_PATHS.length, 19, 'nineteen example and reference targets');
  assert.equal(NAVIGATION_EXCEPTIONS.size, 2, 'two service pages keep an explicit reason');
  for (const [page, reason] of NAVIGATION_EXCEPTIONS) assert.ok(reason.trim().length > 0, page);
  for (const locale of LOCALES)
    for (const page of contentPages)
      assertPageNavigation(locale, page, contentHtml(`${locale}/${page}`));
});

await test('the first page has one entry to each target', () => {
  for (const locale of LOCALES) {
    const html = contentHtml(`${locale}/index.html`);
    const wholeMain = /<main\b[^>]*>([\s\S]*?)<\/main>/u.exec(html)?.[1] ?? '';
    const main = withoutStageNames(wholeMain, locale);
    // The line before the stages leads to the page of the preparation, like the button of the first screen.
    const prep = /<p class="stages__prep">[\s\S]*?<\/p>/u.exec(main)?.[0] ?? '';
    assert.deepEqual(
      anchorsIn(prep).map((link) => link.href),
      ['./guides/preparation.html'],
      `${locale}: the preparation line`,
    );
    const help = /<section [^>]*id="help"[\s\S]*?<\/section>/u.exec(main)?.[0] ?? '';
    assert.match(help, /href="\.\/glossary\.html"/u, `${locale}: the reference section is read`);
    assert.doesNotMatch(help, /guides\/p\d-/u, `${locale}: it repeats no preparation guide`);
    assert.ok(
      main.indexOf(prep) < main.indexOf('<ol class="route-track"'),
      `${locale}: the preparation stands before the stages`,
    );
    const targets = anchorsIn(main.replace(prep, '')).flatMap((link) =>
      link.href ? [link.href] : [],
    );
    assert.ok(targets.length > 10, `${locale}: the first page links are read`);
    // The stage cards open both parts of each stage; the section below keeps only other links.
    assert.deepEqual(
      targets.filter((target, index) => targets.indexOf(target) !== index),
      [],
      `${locale}: repeated links on the first page`,
    );
    const track = /<ol class="route-track"[\s\S]*?<\/ol>/u.exec(main)?.[0] ?? '';
    const trackTargets = anchorsIn(track).flatMap((link) => (link.href ? [link.href] : []));
    assert.equal(
      new Set(trackTargets).size,
      trackTargets.length,
      `${locale}: repeats in the track`,
    );
    assert.ok(
      trackTargets.includes('./guides/intent.html'),
      `${locale}: the track opens course 01`,
    );
    assert.ok(trackTargets.includes('./guides/index.html'), `${locale}: the track opens course 02`);
  }
});

type Step = (typeof routeSteps)[number] | undefined;

/** An example has one way back, to its lesson; a reference page keeps the way to the course too. */
const isExampleOfStep = (page: string, step: Step): boolean =>
  /^(?:guides\/)?examples\//u.test(page) && step !== undefined;

const assertWayBack = (path: string, links: readonly Anchor[], toLesson: boolean): void => {
  assert.equal(links.length, toLesson ? 1 : 2, `${path}: links`);
  if (toLesson) return;
  assert.ok(
    links.some((link) => link.id === '' && link.href && isReturnToMap(path, link.href)),
    `${path}: back link returns to the learning path`,
  );
};

/** The arrow points the way the link goes, mirrored in Hebrew. */
const assertArrows = (path: string, links: readonly Anchor[], toLesson: boolean): void => {
  const [locale = ''] = path.split('/');
  const [ahead, back] = locale === 'he' ? ['←', '→'] : ['→', '←'];
  const next = links.find((link) => link.id === 'next-stage')?.text ?? '';
  const other = links.find((link) => link.id === '')?.text ?? back;
  assert.equal(toLesson ? next.startsWith(back) : next.endsWith(ahead), true, `${path}: ${next}`);
  assert.ok(locale !== 'he' || other.startsWith(back), `${path}: Hebrew back arrow follows RTL`);
};

const assertTarget = (path: string, href: string, step: Step): void => {
  const [locale = ''] = path.split('/');
  const target = resolveLink(path, href);
  if (step) {
    assert.equal(target.path, `${locale}/guides/${step.href}`, `${path}: the referring step`);
    return;
  }
  assert.equal(target.path, `${locale}/index.html`, `${path}: map fallback target`);
  assert.equal(target.fragment, '#sdlc', `${path}: map fallback anchor`);
};

/** The language of the words and of the page itself. */
const assertLanguage = (path: string, html: string, text: string): void => {
  const [locale = ''] = path.split('/');
  if (locale === 'ru') return;
  assert.doesNotMatch(text, /[а-яё]/iu, `${path}: translated`);
  if (locale === 'he') assert.match(html, /<html\b[^>]*\blang="he"[^>]*\bdir="rtl"/u);
};

const assertExampleOrReference = (locale: Locale, page: string, step: Step): void => {
  const path = `${locale}/${page}`;
  const html = contentHtml(path);
  const nav = /<nav class="footer-nav"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
  assert.ok(nav, `${path}: footer nav is present`);
  const links = anchorsIn(nav);
  const toLesson = isExampleOfStep(page, step);
  assertWayBack(path, links, toLesson);
  const nextLink = links.find((link) => link.id === 'next-stage');
  assert.ok(nextLink?.href, `${path}: next link exists`);
  assertTarget(path, nextLink.href, step);
  assert.equal(normalized(nextLink.text), normalized(labelOf(locale, page)), `${path}: label`);
  assertArrows(path, links, toLesson);
  assertLanguage(path, html, nextLink.text);
  assert.match(html, /<link rel="stylesheet" href="[^"]*next-step\.css">/u);
};

await test('example and reference next links follow the first route step that links to the page', () => {
  const plan = planNextSteps();
  assert.equal(plan.size, 19);
  const unreferenced = [...plan.values()]
    .filter((item) => item.referrer === null)
    .map((item) => item.page)
    .sort();
  assert.deepEqual(unreferenced, [
    'glossary.html',
    'guides/examples/credit-calculator-intents/README.html',
    'guides/examples/intent-plan/weak-intent.html',
    'reading.html',
    'roles.html',
  ]);
  for (const next of plan.values()) {
    const step = routeSteps.find((item) => item.id === next.referrer);
    for (const locale of LOCALES) assertExampleOrReference(locale, next.page, step);
  }
});

await test('every maturity map leads to its lessons and returns to the map through the menu', () => {
  for (const locale of LOCALES)
    for (const { levels, learning } of COURSE_STAGES) {
      const path = `${locale}/${levels}`;
      const html = contentHtml(path);
      assert.ok(hasLearningPart(html, learning), `${path}: the lessons of the stage`);
      const menu = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(html)?.[0] ?? '';
      const main = html.replace(menu, '');
      assert.ok(
        anchorsIn(main).every(
          (link) => resolveLink(path, link.href).path !== `${locale}/index.html`,
        ),
        `${path}: no second map link`,
      );
      assert.ok(hasReturnToMap(path, menu), `${path}: map return`);
      const broken = html.replace(/<nav class="part-switch"[\s\S]*?<\/nav>/u, '');
      assert.throws(() => {
        assertPageNavigation(locale, levels, broken);
      }, /next step is missing/u);
    }
});

await test('removing the next-step block from one content page turns the check red', () => {
  const page = 'guides/examples/intent-plan/strong-intent.html';
  const html = contentHtml(`ru/${page}`);
  const broken = html.replace(/<nav class="footer-nav"[\s\S]*?<\/nav>/u, '');
  assert.notEqual(broken, html);
  assert.throws(() => {
    assertPageNavigation('ru', page, broken);
  }, /next step is missing/u);
});
