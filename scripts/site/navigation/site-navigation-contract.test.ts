import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

import { planLearningSite } from '../build/build-learning-pages.ts';
import {
  courseNavigationRow,
  NAV_ESCAPE_HANDLER,
  PUBLIC_ROOT,
  renderSiteNavigation,
  replaceSiteNavigation,
  withNavigationRow,
  type NavigationTarget,
  type SiteSection,
} from './site-navigation-contract.ts';

type LinkItem = Readonly<{
  id: string;
  href: string;
  current: string;
  label: string;
}>;

const clean = (text: string): string => text.replaceAll('\u00a0', ' ');

const links = (html: string): LinkItem[] =>
  [...html.matchAll(/<a\b([^>]*)>([^<]+)<\/a>/gu)].map(([, attributes, label]) => {
    const attrs = attributes ?? '';
    return {
      id: /data-nav-item="([^"]+)"/u.exec(attrs)?.[1] ?? '',
      href: /href="([^"]+)"/u.exec(attrs)?.[1] ?? '',
      current: /aria-current="([^"]+)"/u.exec(attrs)?.[1] ?? '',
      label: clean(label ?? ''),
    };
  });

const expectedLinks = (row: 'public' | 'nested' = 'public'): LinkItem[] => {
  const root = row === 'nested' ? `${PUBLIC_ROOT}../` : PUBLIC_ROOT;
  return [
    { id: 'map', href: `${root}#sdlc`, current: '', label: 'Карта' },
    {
      id: 'intent',
      href: `${PUBLIC_ROOT}guides/intent.html`,
      current: '',
      label: 'Намерение и план',
    },
    { id: 'analysis', href: `${PUBLIC_ROOT}guides/index.html`, current: '', label: 'Анализ' },
    { id: 'reference', href: `${root}#help`, current: '', label: 'Справка' },
  ];
};

const withCurrent = (items: LinkItem[], id: string, mark: string): LinkItem[] =>
  items.map((item) => (item.id === id ? { ...item, current: mark } : item));

await test('the landing menu lists the four destinations in order and marks the map page', () => {
  const html = renderSiteNavigation({ section: 'analysis', landing: true });
  assert.match(html, /class="site-topbar site-topbar--root"/u);
  assert.deepEqual(links(html), [
    { id: 'map', href: './', current: 'page', label: 'Карта' },
    {
      id: 'intent',
      href: `${PUBLIC_ROOT}guides/intent.html`,
      current: '',
      label: 'Намерение и план',
    },
    {
      id: 'analysis',
      href: `${PUBLIC_ROOT}guides/index.html`,
      current: '',
      label: 'Анализ',
    },
    { id: 'reference', href: '#help', current: '', label: 'Справка' },
  ]);
  assert.match(html, /<button class="site-nav-more"[^>]*>Меню<\/button>/u);
  assert.doesNotMatch(html, /site-catalog-return|data-catalog-return/u);
  assert.equal(withNavigationRow(html, 'nested'), html);
});

await test('the public menu lists five destinations in order and marks the page or its section', () => {
  const cases: readonly (readonly [NavigationTarget, string, string])[] = [
    [{ section: 'analysis' }, 'analysis', 'location'],
    [{ section: 'analysis', sectionPage: true }, 'analysis', 'page'],
    [{ section: 'intent' }, 'intent', 'location'],
    [{ section: 'intent', sectionPage: true }, 'intent', 'page'],
    [{ section: 'help' }, 'reference', 'location'],
  ];
  for (const [target, id, mark] of cases) {
    const html = renderSiteNavigation(target);
    assert.deepEqual(links(html), withCurrent(expectedLinks(), id, mark), `${target.section}`);
    assert.match(html, /<button class="site-nav-more"[^>]*>Меню<\/button>/u);
    assert.equal(html.match(/data-catalog-return|site-catalog-return/gu), null);
    assert.doesNotMatch(html, /data-nav-item="environment"|#environment|Среда\s+и\s+контуры/u);
  }
});

await test('the nested row points the map and reference at the catalog root', () => {
  const sections: readonly SiteSection[] = ['analysis', 'intent', 'help'];
  const nestedAddress = (id: string, href: string): string =>
    id === 'map' ? `${PUBLIC_ROOT}../#sdlc` : id === 'reference' ? `${PUBLIC_ROOT}../#help` : href;
  for (const section of sections) {
    const publicItems = links(renderSiteNavigation({ section }));
    const nestedItems = links(renderSiteNavigation({ section, row: 'nested' }));
    assert.deepEqual(
      publicItems.map(({ id, label, current }) => ({ id, label, current })),
      nestedItems.map(({ id, label, current }) => ({ id, label, current })),
      section,
    );
    for (const [index, item] of publicItems.entries()) {
      const nested = nestedItems[index];
      assert.ok(nested, `${section}: ${item.id}`);
      assert.equal(nested.href, nestedAddress(item.id, item.href), `${section}: ${item.id}`);
    }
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
  const state = { removed: '', focused: false };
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
  const document = {
    documentElement: {
      style: {
        removeProperty: (name: string) => {
          state.removed = name;
        },
      },
    },
  };
  const context = createContext({ event: { key: 'Escape' }, document, nav });
  runInContext(`(function(){${NAV_ESCAPE_HANDLER}}).call(nav)`, context);
  assert.equal(navAttributes.get('data-expanded'), 'false');
  assert.equal(buttonAttributes.get('aria-expanded'), 'false');
  assert.equal(state.focused, true);
  assert.equal(state.removed, '--site-nav-reserve');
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
      { section: 'analysis', row, navClass: 'deck-topbar site-topbar', preservePageActions: true },
    );
  const sections: readonly SiteSection[] = ['analysis', 'help'];
  for (const section of sections) {
    const pub = replaceSiteNavigation(page('<nav data-global-nav></nav>'), { section });
    const own = replaceSiteNavigation(page('<nav data-global-nav></nav>'), {
      section,
      row: 'nested',
    });
    assert.equal(withNavigationRow(pub, 'nested'), own, section);
    assert.equal(withNavigationRow(pub, 'public'), pub, section);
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

await test('every built page lists the five menu items in their language', () => {
  const expected: Readonly<
    Record<string, Readonly<{ links: readonly string[]; language: string }>>
  > = {
    en: { links: ['Map', 'Intent and plan', 'Analysis', 'Reference'], language: 'Language' },
    ru: { links: ['Карта', 'Намерение и план', 'Анализ', 'Справка'], language: 'Язык' },
    he: { links: ['מפה', 'כוונה ותוכנית', 'ניתוח דרישות', 'עזרה'], language: 'שפה' },
  };
  for (const [locale, wanted] of Object.entries(expected)) {
    const pages = [...builtSite].filter(
      ([path, html]) =>
        path.startsWith(`${locale}/`) && path.endsWith('.html') && html.includes('data-global-nav'),
    );
    for (const [path] of pages) {
      const nav = pageNav(path);
      const labels = [...nav.matchAll(/<a\b[^>]*data-nav-item="[^"]+"[^>]*>([^<]+)<\/a>/gu)].map(
        ([, label]) => clean(label ?? ''),
      );
      assert.deepEqual(labels, [...wanted.links], `${path}: menu items`);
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

await test('the menu marks the section page with page and interior pages with location', () => {
  const cases: readonly (readonly [string, string, string])[] = [
    ['index.html', 'map', 'page'],
    ['guides/intent.html', 'intent', 'page'],
    ['guides/i1-effect.html', 'intent', 'location'],
    ['intent-maturity-map.html', 'intent', 'location'],
    ['guides/index.html', 'analysis', 'page'],
    ['guides/s4b-legacy.html', 'analysis', 'location'],
    ['guides/p4-metarepository.html', 'analysis', 'location'],
    ['analytics-process-sdd.html', 'analysis', 'location'],
    ['roles.html', 'reference', 'location'],
    ['glossary.html', 'reference', 'location'],
    ['corporate-resources.html', 'reference', 'location'],
  ];
  for (const locale of ['en', 'ru', 'he']) {
    for (const [page, id, mark] of cases) {
      const nav = pageNav(`${locale}/${page}`);
      const current = [...nav.matchAll(/<a\b([^>]*)>([^<]+)<\/a>/gu)].flatMap(([, attributes]) => {
        const attrs = attributes ?? '';
        const item = /data-nav-item="([^"]+)"/u.exec(attrs)?.[1];
        const aria = /aria-current="([^"]+)"/u.exec(attrs)?.[1];
        return item === undefined || aria === undefined ? [] : [{ id: item, aria }];
      });
      assert.deepEqual(current, [{ id, aria: mark }], `${locale}/${page}`);
    }
  }
});

const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const menuDirectlyUnderBody = (html: string): boolean => {
  const body = /<body\b[^>]*>/u.exec(html);
  const menu = /<nav\b[^>]*data-global-nav/u.exec(html);
  if (!body || !menu) return false;
  const before = html
    .slice(body.index + body[0].length, menu.index)
    .replace(/<!--[\s\S]*?-->/gu, '');
  const stack: string[] = [];
  for (const [tag, name] of before.matchAll(/<\/?([a-zA-Z][\w:-]*)\b[^>]*>/gu)) {
    const element = (name ?? '').toLowerCase();
    if (tag.startsWith('</')) {
      if (stack.pop() !== element) return false;
    } else if (!tag.endsWith('/>') && !VOID_ELEMENTS.has(element)) {
      stack.push(element);
    }
  }
  return stack.length === 0;
};

await test('every built page keeps the menu as a direct child of body', () => {
  let checked = 0;
  for (const [path, html] of builtSite) {
    if (!path.endsWith('.html') || !html.includes('data-global-nav')) continue;
    assert.ok(menuDirectlyUnderBody(html), path);
    checked += 1;
  }
  assert.ok(checked > 100, `checked ${checked} pages`);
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
    for (const page of ['guides/p1-zachem.html', 'guides/s4b-legacy.html']) {
      const path = `${locale}/${page}`;
      const html = pageHtml(path);
      const body = /<body\b[^>]*>/u.exec(html);
      assert.ok(body, path);
      assert.ok(menuDirectlyUnderBody(html), `${path}: menu is a direct child of body`);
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
      assert.match(
        header,
        /data-nav-item="analysis"[^>]*aria-current="location"/u,
        `${path}: analysis section`,
      );
    }
  }
});
