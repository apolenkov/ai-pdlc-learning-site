import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { test } from 'node:test';

import routeSteps from '../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { planLearningSite } from '../build/build-learning-pages.ts';
import { examplePagePath } from './example-pages.ts';
import { EXAMPLE_MARKDOWN } from '../../guides/guide-content.ts';
import * as russian from './page-next-step.ts';
import { importEnglishEdition } from '../../i18n/edition/english.ts';
import { pageOutputPaths } from '../build/pages-route-manifest.ts';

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
  [
    'observation-maturity-map.html',
    'the last maturity map of the route: there is no next stage, and its menu returns to the map',
  ],
]);

type Anchor = { attrs: string; href: string; id: string; text: string };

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
  const locale = entryPath.split('/')[0];
  if (path === `${locale}/guides/index.html` || path === `${locale}/guides/intent.html`)
    return true;
  return path === `${locale}/index.html` && fragment === '#sdlc';
};

const stageNextText: Record<Locale, RegExp> = {
  ru: /^Следующий этап:/u,
  en: /^Next stage:/u,
  he: /^(?:השלב הבא:|שלב הבא:)/u,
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

const hasStageNext = (html: string, locale: Locale): boolean => {
  const nav = /<nav class="stage-maturity__next"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
  return (
    nav !== undefined &&
    anchorsIn(nav).some((anchor) => !!anchor.href && stageNextText[locale].test(anchor.text))
  );
};

const hasHeroStart = (html: string): boolean =>
  anchorsIn(html).some(
    (anchor) => !!anchor.href && /class="[^"]*\bhero-start\b/u.test(anchor.attrs),
  );

const hasMetaRouteNext = (html: string): boolean =>
  /<nav class="meta-route"[^>]*>[\s\S]*?<a\b[^>]*\brel="next"[^>]*>/u.test(html);

const hasIntentRouteLinks = (html: string): boolean => {
  const links = /<div class="route-links">([\s\S]*?)<\/div>/u.exec(html)?.[1];
  return links !== undefined && anchorsIn(links).some((anchor) => !!anchor.href);
};

const stageTrack = (html: string): string =>
  /<ol class="route-track"[^>]*>([\s\S]*?)<\/ol>/u.exec(html)?.[1] ?? '';

/** On the first page the map itself is the next step: each of the seven stages opens something. */
const everyStageOpens = (html: string): boolean => {
  const stages = stageTrack(html).split('<li ').slice(1, 8);
  return stages.length === 7 && stages.every((stage) => anchorsIn(stage).some((link) => link.href));
};

const hasNextStep = (_entryPath: string, page: string, html: string, locale: Locale): boolean => {
  if (hasFooterNext(html)) return true;
  if (hasStageNext(html, locale)) return true;
  if (hasMetaRouteNext(html)) return true;
  if (page === 'index.html') return everyStageOpens(html);
  if ((page === 'guides/index.html' || page === 'guides/intent.html') && hasHeroStart(html))
    return true;
  return page === 'intent-maturity-map.html' && hasIntentRouteLinks(html);
};

const assertPageNavigation = (locale: Locale, page: string, html: string): void => {
  const exception = NAVIGATION_EXCEPTIONS.get(page);
  const entryPath = `${locale}/${page}`;
  if (page !== 'index.html')
    assert.ok(hasReturnToMap(entryPath, html), `${entryPath}: return to the map is missing`);
  if (page === 'analytics-process-sdd.html' || page === 'observation-maturity-map.html') {
    assert.ok(exception, 'every next-step exception has an explicit reason');
    return;
  }
  assert.ok(hasNextStep(entryPath, page, html, locale), `${entryPath}: next step is missing`);
};

const contentHtml = (path: string): string => {
  const entry = entries.find((item) => item.path === path);
  assert.ok(entry && 'content' in entry, `built content for ${path}`);
  return entry.content;
};

const normalized = (value: string): string => value.replace(/\s+/gu, ' ').trim();

await test('every content page on three languages has a map return and a next step', () => {
  assert.equal(contentPages.length, 49, 'the public content inventory has 49 pages');
  assert.equal(NEXT_STEP_PAGE_PATHS.length, 19, 'nineteen example and reference targets');
  assert.equal(NAVIGATION_EXCEPTIONS.size, 3, 'three service pages keep an explicit reason');
  for (const [page, reason] of NAVIGATION_EXCEPTIONS) assert.ok(reason.trim().length > 0, page);
  for (const locale of LOCALES)
    for (const page of contentPages)
      assertPageNavigation(locale, page, contentHtml(`${locale}/${page}`));
});

await test('the first page has one entry to each target', () => {
  for (const locale of LOCALES) {
    const html = contentHtml(`${locale}/index.html`);
    const main = /<main\b[^>]*>([\s\S]*?)<\/main>/u.exec(html)?.[1] ?? '';
    // The preparation row before the stages lists its four guides, whatever else links to them.
    const prep = /<div class="stages__prep">[\s\S]*?<\/div>/u.exec(main)?.[0] ?? '';
    assert.deepEqual(
      anchorsIn(prep).map((link) => link.href),
      ['p1-zachem', 'p2-git', 'p3-sdd', 'p4-metarepository'].map((name) => `./guides/${name}.html`),
      `${locale}: the preparation row`,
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
    // The stage track opens both courses; the sections below keep only other links.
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
    for (const locale of LOCALES) {
      const path = `${locale}/${next.page}`;
      const html = contentHtml(path);
      const nav = /<nav class="footer-nav"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
      assert.ok(nav, `${path}: footer nav is present`);
      const links = anchorsIn(nav);
      assert.equal(links.length, 2, `${path}: back and next links`);
      assert.ok(
        links.some((link) => link.id === '' && link.href && isReturnToMap(path, link.href)),
        `${path}: back link returns to the learning path`,
      );
      const nextLink = links.find((link) => link.id === 'next-stage');
      assert.ok(nextLink?.href, `${path}: next link exists`);
      const target = resolveLink(path, nextLink.href);
      if (step) {
        assert.equal(
          target.path,
          `${locale}/guides/${step.href}`,
          `${path}: next target is the referring step`,
        );
      } else {
        assert.equal(target.path, `${locale}/index.html`, `${path}: map fallback target`);
        assert.equal(target.fragment, '#sdlc', `${path}: map fallback anchor`);
      }
      assert.equal(
        normalized(nextLink.text),
        normalized(labelOf(locale, next.page)),
        `${path}: label`,
      );
      if (locale !== 'ru') assert.doesNotMatch(nextLink.text, /[а-яё]/iu, `${path}: translated`);
      if (locale === 'en') assert.doesNotMatch(nextLink.text, /back/iu, `${path}: forward wording`);
      if (locale === 'he') {
        assert.ok(nextLink.text.endsWith('←'), `${path}: Hebrew next arrow follows RTL`);
        const back = links.find((link) => link.id === '');
        assert.ok(back?.text.startsWith('→'), `${path}: Hebrew back arrow follows RTL`);
        assert.match(html, /<html\b[^>]*\blang="he"[^>]*\bdir="rtl"/u);
      } else {
        assert.ok(nextLink.text.endsWith('→'), `${path}: next arrow points forward`);
      }
      assert.match(html, /<link rel="stylesheet" href="[^"]*next-step\.css">/u);
    }
  }
});

await test('the last maturity map has no map link in its route nav and returns through the menu', () => {
  for (const locale of LOCALES) {
    const path = `${locale}/observation-maturity-map.html`;
    const html = contentHtml(path);
    const nav = /<nav class="stage-maturity__next"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
    assert.ok(nav, `${path}: maturity route nav`);
    const links = anchorsIn(nav);
    assert.equal(links.length, 1, `${path}: only the previous stage remains`);
    assert.match(links[0]?.text ?? '', /^(?:← Предыдущий этап:|← Previous stage:|→ שלב קודם:)/u);
    assert.ok(
      links.every((link) => resolveLink(path, link.href).path !== `${locale}/index.html`),
      `${path}: no second map link in the route nav`,
    );
    assert.ok(hasReturnToMap(path, html), `${path}: map return`);
  }
});

await test('removing the next-step block from one content page turns the check red', () => {
  const page = 'guides/examples/intent-plan/strong-intent.html';
  const html = contentHtml(`ru/${page}`);
  const broken = html.replace(/<nav class="footer-nav"[\s\S]*?<\/nav>/u, '');
  assert.notEqual(broken, html);
  assert.throws(() => assertPageNavigation('ru', page, broken), /next step is missing/u);
});
