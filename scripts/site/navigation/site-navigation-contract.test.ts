import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

import { planLearningSite } from '../build/build-learning-pages.ts';
import {
  courseNavigationRow,
  type MenuPlace,
  NAV_ESCAPE_HANDLER,
  type NavigationTarget,
  PUBLIC_ROOT,
  renderSiteNavigation,
  replaceSiteNavigation,
  withNavigationRow,
} from './site-navigation-contract.ts';

type LinkItem = Readonly<{
  id: string;
  href: string;
  current: string;
  label: string;
}>;

const clean = (text: string): string => text.replaceAll('\u00a0', ' ');

/** The items of the menu row; the stages item is a button, the links of its list have no item name. */
const items = (html: string): LinkItem[] =>
  [...html.matchAll(/<(?:a|button)\b([^>]*data-nav-item="[^>]*)>([^<]+)<\/(?:a|button)>/gu)].map(
    ([, attributes, label]) => {
      const attrs = attributes ?? '';
      return {
        id: /data-nav-item="([^"]+)"/u.exec(attrs)?.[1] ?? '',
        href: /href="([^"]+)"/u.exec(attrs)?.[1] ?? '',
        current: /aria-current="([^"]+)"/u.exec(attrs)?.[1] ?? '',
        label: clean(label ?? ''),
      };
    },
  );

const expectedItems = (row: 'public' | 'nested' = 'public'): LinkItem[] => {
  const root = row === 'nested' ? `${PUBLIC_ROOT}../` : PUBLIC_ROOT;
  return [
    { id: 'map', href: `${root}#sdlc`, current: '', label: 'Карта' },
    { id: 'stages', href: '', current: '', label: 'Этапы' },
    { id: 'reference', href: `${root}#help`, current: '', label: 'Справка' },
  ];
};

const INTENT_COURSE: MenuPlace = { stage: 1, part: 'learning', mark: 'page' };
const ANALYSIS_LESSON: MenuPlace = { stage: 2, part: 'learning', mark: 'location' };
const RELEASE_LEVELS: MenuPlace = { stage: 6, part: 'levels', mark: 'page' };

const withCurrent = (row: LinkItem[], id: string, mark: string): LinkItem[] =>
  row.map((item) => (item.id === id ? { ...item, current: mark } : item));

/** A page, the menu item it marks and the mark. */
const MENU_CASES: readonly (readonly [NavigationTarget, string, string])[] = [
  [{ place: ANALYSIS_LESSON }, 'stages', 'true'],
  [{ place: INTENT_COURSE }, 'stages', 'true'],
  [{ place: RELEASE_LEVELS }, 'stages', 'true'],
  [{ place: 'help' }, 'reference', 'location'],
  [{}, 'none', ''],
];

const stagesList = (html: string): string => {
  const list = /<ul class="site-stages"[\s\S]*?<\/ul>/u.exec(html)?.[0];
  assert.ok(list, 'the menu has the list of stages');
  return list;
};

await test('the landing menu lists the three items in order and marks the map page', () => {
  const html = renderSiteNavigation({ landing: true });
  assert.match(html, /class="site-topbar site-topbar--root"/u);
  assert.deepEqual(items(html), [
    { id: 'map', href: './', current: 'page', label: 'Карта' },
    { id: 'stages', href: '', current: '', label: 'Этапы' },
    { id: 'reference', href: '#help', current: '', label: 'Справка' },
  ]);
  assert.match(html, /<button class="site-nav-more"[^>]*>Меню<\/button>/u);
  assert.doesNotMatch(html, /site-catalog-return|data-catalog-return/u);
  assert.equal(withNavigationRow(html, 'nested'), html);
});

await test('the public menu lists its items in order and marks the stages or the reference', () => {
  for (const [target, id, mark] of MENU_CASES) {
    const html = renderSiteNavigation(target);
    const name = JSON.stringify(target);
    assert.deepEqual(items(html), withCurrent(expectedItems(), id, mark), name);
    assert.match(html, /<button class="site-nav-more"[^>]*>Меню<\/button>/u);
    assert.equal(html.match(/data-catalog-return|site-catalog-return/gu), null);
    assert.doesNotMatch(html, /data-nav-item="environment"|#environment|Среда\s+и\s+контуры/u);
  }
});

await test('the nested row points the map and reference at the catalog root', () => {
  for (const [target, id, mark] of MENU_CASES) {
    const nested = renderSiteNavigation({ ...target, row: 'nested' });
    assert.deepEqual(items(nested), withCurrent(expectedItems('nested'), id, mark), id);
    // The stages belong to the course, so their pages keep their addresses in both rows.
    assert.equal(stagesList(nested), stagesList(renderSiteNavigation(target)), id);
  }
});

await test('COURSE_NAV picks the row and refuses an unknown one', () => {
  assert.equal(courseNavigationRow(undefined), 'public');
  assert.equal(courseNavigationRow('public'), 'public');
  assert.equal(courseNavigationRow('nested'), 'nested');
  assert.throws(() => courseNavigationRow('Public'), /COURSE_NAV must be public or nested/u);
  assert.throws(() => courseNavigationRow(''), /COURSE_NAV must be public or nested, not $/u);
});

await test('Escape closes the phone menu and returns focus to the Menu button', () => {
  const state = { focused: false };
  const navAttributes = new Map<string, string>([['data-expanded', 'true']]);
  const buttonAttributes = new Map<string, string>([['aria-expanded', 'true']]);
  const button = {
    setAttribute: (name: string, value: string) => buttonAttributes.set(name, value),
    focus: () => {
      state.focused = true;
    },
  };
  const nav = {
    getAttribute: (name: string) => navAttributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => navAttributes.set(name, value),
    querySelector: (selector: string) => (selector === '.site-nav-more' ? button : null),
  };
  const context = createContext({ event: { key: 'Escape' }, nav });
  runInContext(`(function(){${NAV_ESCAPE_HANDLER}}).call(nav)`, context);
  assert.equal(navAttributes.get('data-expanded'), 'false');
  assert.equal(buttonAttributes.get('aria-expanded'), 'false');
  assert.equal(state.focused, true);
});

await test('a built public page turns into the same page written for the nested row', () => {
  const page = (nav: string): string =>
    `<html data-section="analysis"><body>${nav}<main>x</main></body></html>`;
  const deckControls =
    '<span class="counter">1 / 9</span><button id="overview-toggle">Обзор</button>';
  const deck = (row: 'public' | 'nested'): string =>
    replaceSiteNavigation(
      page(
        `<nav class="deck-topbar site-topbar" data-global-nav><div class="site-page-actions">${deckControls}</div></nav>`,
      ),
      { row, navClass: 'deck-topbar site-topbar', preservePageActions: true },
    );
  const places: readonly MenuPlace[] = [INTENT_COURSE, ANALYSIS_LESSON, RELEASE_LEVELS, 'help'];
  for (const place of places) {
    const name = JSON.stringify(place);
    const pub = replaceSiteNavigation(page('<nav data-global-nav></nav>'), { place });
    const own = replaceSiteNavigation(page('<nav data-global-nav></nav>'), {
      place,
      row: 'nested',
    });
    assert.equal(withNavigationRow(pub, 'nested'), own, name);
    assert.equal(withNavigationRow(pub, 'public'), pub, name);
  }
  assert.equal(withNavigationRow(deck('public'), 'nested'), deck('nested'));
  assert.match(deck('nested'), /Обзор<\/button><\/div><\/nav>/u);
  assert.equal(withNavigationRow(page('<p>no menu</p>'), 'nested'), page('<p>no menu</p>'));
});

const builtSite = new Map(
  (await planLearningSite()).flatMap((entry): [string, string][] =>
    'content' in entry ? [[entry.path, entry.content]] : [],
  ),
);

const pageHtml = (path: string): string => {
  const html = builtSite.get(path);
  assert.ok(html, `missing built page ${path}`);
  return html;
};

const pageNav = (path: string): string => {
  const nav = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(pageHtml(path))?.[0];
  assert.ok(nav, `${path}: menu`);
  return nav;
};

await test('every built page lists the menu items in its language', () => {
  const expected: Readonly<
    Record<string, Readonly<{ links: readonly string[]; language: string }>>
  > = {
    en: { links: ['Map', 'Stages', 'Reference'], language: 'Language' },
    ru: { links: ['Карта', 'Этапы', 'Справка'], language: 'Язык' },
    he: { links: ['מפה', 'שלבים', 'עזרה'], language: 'שפה' },
  };
  for (const [locale, wanted] of Object.entries(expected)) {
    const pages = [...builtSite].filter(
      ([path, html]) =>
        path.startsWith(`${locale}/`) && path.endsWith('.html') && html.includes('data-global-nav'),
    );
    for (const [path] of pages) {
      const nav = pageNav(path);
      assert.deepEqual(
        items(nav).map(({ label }) => label),
        [...wanted.links],
        `${path}: menu items`,
      );
      const language =
        /<details class="language-switch"><summary>([^<]+)<\/summary>/u.exec(nav)?.[1] ?? '';
      assert.equal(language, wanted.language, `${path}: language item`);
      const reference = nav.lastIndexOf('data-nav-item="reference"');
      assert.ok(
        reference >= 0 && reference < nav.indexOf('class="language-switch"'),
        `${path}: language is last`,
      );
    }
    assert.ok(pages.length > 20, `${locale}: pages checked`);
  }
});

/** A page, its marks on the menu row and the marks inside the stages list. */
const course = (page: string): string => `../guides/${page}.html`;
const PAGE_MARKS: readonly (readonly [string, readonly string[], readonly string[]])[] = [
  ['index.html', ['map page'], []],
  ['guides/intent.html', ['stages true'], [`${course('intent')} page`]],
  ['guides/i1-effect.html', ['stages true'], [`${course('intent')} location`]],
  ['intent-maturity-map.html', ['stages true'], ['./intent-maturity-map.html page']],
  ['analysis-maturity-map.html', ['stages true'], ['./analysis-maturity-map.html page']],
  ['guides/index.html', ['stages true'], [`${course('index')} page`]],
  ['guides/s4b-legacy.html', ['stages true'], [`${course('index')} location`]],
  ['guides/t1-testing.html', ['stages true'], [`${course('t1-testing')} page`]],
  ['guides/preparation.html', ['stages true'], [`${course('preparation')} page`]],
  ['guides/p4-metarepository.html', ['stages true'], [`${course('preparation')} location`]],
  ['analytics-process-sdd.html', [], []],
  ['roles.html', ['reference location'], []],
  ['glossary.html', ['reference location'], []],
  ['reading.html', ['reference location'], []],
  ['corporate-resources.html', ['reference location'], []],
];

await test('the menu marks the current item and, in its list, the page or the course around it', () => {
  for (const locale of ['en', 'ru', 'he'])
    for (const [page, row, listed] of PAGE_MARKS) {
      const nav = pageNav(`${locale}/${page}`);
      const current = items(nav).filter((item) => item.current);
      assert.deepEqual(
        current.map((item) => `${item.id} ${item.current}`),
        row,
        `${locale}/${page}`,
      );
      const marked = stagesList(nav).matchAll(/href="([^"]+)" aria-current="([^"]+)"/gu);
      assert.deepEqual(
        [...marked].map((match) => match.slice(1).join(' ')),
        listed,
        `${locale}/${page}: stages list`,
      );
    }
});

await test('shared menu phrases do not translate page text outside the menu', () => {
  const html = pageHtml('ru/corporate-resources.html');
  assert.match(
    html,
    /<a\b[^>]*href="https:\/\/docs\.continue\.dev\/"[^>]*>Continue<\/a>/u,
    'the product name Continue stays as on the page',
  );
});

await test('a built lesson keeps one map link in its whole header and a plain map crumb', () => {
  for (const locale of ['en', 'ru', 'he']) {
    for (const [page, stage] of [
      ['guides/p1-zachem.html', 'preparation'],
      ['guides/s4b-legacy.html', 'index'],
    ] as const) {
      const path = `${locale}/${page}`;
      const html = pageHtml(path);
      const body = /<body\b[^>]*>/u.exec(html);
      assert.ok(body, path);
      const after = html.slice(body.index + body[0].length);
      const navStart = after.search(/<nav\b[^>]*data-global-nav/u);
      assert.ok(navStart >= 0, `${path}: menu`);
      const shell = after.indexOf('<div class="shell">', navStart);
      assert.ok(shell > navStart, `${path}: shell`);
      const header = after.slice(navStart, shell);
      const mapLinks = [...header.matchAll(/<a\b[^>]*href="([^"]*#sdlc)"/gu)];
      assert.equal(mapLinks.length, 1, `${path}: one map link in the whole header`);
      assert.match(header, /data-nav-item="map"[^>]*href="[^"]*#sdlc"/u, path);
      assert.doesNotMatch(header, /data-catalog-return|site-catalog-return/u, path);
      const crumbs = /<nav class="site-crumbs"[^>]*>[\s\S]*?<\/nav>/u.exec(header)?.[0] ?? '';
      assert.ok(crumbs, `${path}: crumbs`);
      assert.match(crumbs, /<ol><li>[^<]+<\/li>/u, `${path}: plain map crumb`);
      assert.doesNotMatch(crumbs, /<a\b[^>]*href="[^"]*#sdlc"/u, `${path}: no map link crumb`);
      const link = new RegExp(`</li><li><a href="[^"]*${stage}\\.html">[^<]+</a></li>`, 'u');
      assert.match(crumbs, link, `${path}: the stage is the second crumb`);
    }
  }
});
