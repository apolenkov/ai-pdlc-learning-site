import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const WIDTHS = [390, 1024, 1440];
const PAGES = [
  'index.html',
  'guides/s4b-legacy.html',
  'guides/p4-metarepository.html',
  'guides/index.html',
  'roles.html',
  'intent-maturity-map.html',
];
const LANDING_LABELS = { en: 'Map', ru: 'Карта', he: 'מפה' };
const CRUMBS = {
  'roles.html': ['All stages', 'Reference', 'Roles and responsibilities'],
  'glossary.html': ['All stages', 'Reference', 'Glossary'],
  'reading.html': ['All stages', 'Reference', 'What to read'],
  'corporate-resources.html': ['All stages', 'Reference', 'Resources'],
  'intent-maturity-map.html': ['All stages', 'Maturity level: Intent and plan'],
  'analysis-maturity-map.html': ['All stages', 'Maturity level: Requirements analysis'],
  'guides/index.html': ['All stages', 'Requirements analysis'],
  'guides/preparation.html': ['All stages', 'Preparation'],
  'guides/p4-metarepository.html': [
    'All stages',
    'Preparation · all steps',
    'Product metarepository',
  ],
  'guides/a1-architecture.html': ['All stages', 'Architecture and design'],
  'guides/s4b-legacy.html': [
    'All stages',
    'Requirements analysis · all steps',
    'Step 6b · Documenting an existing product',
  ],
};

type PageTop = Readonly<{
  menuUnderBody: boolean;
  menuBottom: number;
  headingTop: number;
}>;

/** Where the menu with the route strip ends and where the heading starts, in pixels from the top of the window. */
const readPageTop = (page: Page): Promise<PageTop> =>
  page.evaluate(() => {
    const menu = document.querySelector('[data-global-nav]');
    const bars = [menu, document.querySelector('.course-route')];
    return {
      menuUnderBody: menu?.parentElement === document.body,
      menuBottom: Math.max(...bars.map((bar) => bar?.getBoundingClientRect().bottom ?? 0)),
      headingTop: document.querySelector('h1')?.getBoundingClientRect().top ?? 0,
    };
  });

const readCrumbs = async (page: Page): Promise<string[]> => {
  await page.waitForSelector('.site-crumbs li');
  return page.$$eval('.site-crumbs li', (items) =>
    items.map((item) => item.textContent.replace(/\s+/gu, ' ').trim()),
  );
};

const readMarkedItems = (page: Page): Promise<string[]> =>
  page.$$eval('[data-nav-item][aria-current]', (items) =>
    // The selector itself guarantees the attribute, so the fallback stays out of reach.
    items.map((item) => `${item.textContent.trim()}: ${item.getAttribute('aria-current') ?? ''}`),
  );

await test('the top of a page', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'page-top-');

  await t.test('the heading starts below the menu, and nothing wraps the menu', async () => {
    const views = ['en', 'he'].flatMap((locale) =>
      PAGES.flatMap((path) => WIDTHS.map((width) => ({ locale, path, width }))),
    );
    for (const { locale, path, width } of views) {
      await page.setViewport({ width, height: 900 });
      await page.goto(`${origin}/${locale}/${path}`, { waitUntil: 'load' });
      const { menuUnderBody, menuBottom, headingTop } = await readPageTop(page);
      const label = `${locale}/${path} at ${width}px: menu ${menuBottom}, heading ${headingTop}`;
      assert.ok(menuUnderBody, label);
      assert.ok(headingTop > menuBottom, label);
      assert.ok(headingTop < menuBottom + 200, label);
    }
  });

  await t.test('the landing marks the map as the current page', async () => {
    for (const [locale, label] of Object.entries(LANDING_LABELS)) {
      await page.goto(`${origin}/${locale}/index.html`, { waitUntil: 'load' });
      assert.deepEqual(await readMarkedItems(page), [`${label}: page`]);
    }
  });

  await t.test('the crumbs name the stage or the section of the page', async () => {
    for (const [path, expected] of Object.entries(CRUMBS)) {
      await page.goto(`${origin}/en/${path}`, { waitUntil: 'load' });
      assert.deepEqual(await readCrumbs(page), expected, path);
    }
  });
});

const SKIP_VIEWS = [
  [1440, 900, 100],
  [1024, 768, 100],
  [390, 844, 100],
  [375, 667, 100],
  [360, 640, 100],
  [360, 640, 160],
] as const;

const skipRing = (page: Page) =>
  page.$eval('.skip-link:focus-visible', (link) => {
    const box = link.getBoundingClientRect();
    const style = getComputedStyle(link);
    const stroke = Number.parseFloat(style.outlineWidth);
    const ring = stroke + Number.parseFloat(style.outlineOffset);
    const edges = [
      box.left - ring,
      innerWidth - box.right - ring,
      box.top - ring,
      innerHeight - box.bottom - ring,
    ];
    return { edges, stroke, ring, fits: link.scrollWidth <= link.clientWidth };
  });

await test('the first Tab keeps the whole skip link focus ring on screen', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'skip-ring-');
  for (const locale of ['ru', 'he']) {
    for (const [width, height, scale] of SKIP_VIEWS) {
      await t.test(`${locale} ${width} at ${scale}%`, async () => {
        await page.setViewport({ width, height });
        await page.goto(`${origin}/${locale}/guides/intent.html`);
        await page.evaluate(async (size) => {
          document.documentElement.style.fontSize = `${size}%`;
          await document.fonts.ready;
        }, scale);
        await page.keyboard.press('Tab');
        const { edges, stroke, ring, fits } = await skipRing(page);
        assert.equal(stroke, 3);
        assert.equal(ring, 5);
        assert.ok(
          edges.every((gap) => gap >= 7),
          `left, right, top, bottom: ${edges.join(', ')}`,
        );
        assert.ok(fits, 'the text wraps within the focused link');
      });
    }
  }
});
