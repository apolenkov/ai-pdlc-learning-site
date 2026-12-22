import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../../lib/browser-test-support.ts';

const WIDTHS = [1024, 1440] as const;
const LAYOUT_LOCALES = ['en', 'he'] as const;
const LAYOUT_PAGES = [
  ['lesson', 'guides/s4b-legacy.html'],
  ['map', 'guides/index.html'],
  ['help', 'roles.html'],
  ['maturity map', 'intent-maturity-map.html'],
] as const;
const LANDINGS = [
  ['en', 'Map'],
  ['ru', 'Карта'],
  ['he', 'מפה'],
] as const;
const SECTION_CRUMBS = [
  ['roles.html', 'Reference'],
  ['glossary.html', 'Reference'],
  ['corporate-resources.html', 'Reference'],
  ['intent-maturity-map.html', 'Intent and plan'],
] as const;
const UNCHANGED_CRUMBS = [
  ['guides/index.html', ['Map', 'Analysis course']],
  [
    'guides/s4b-legacy.html',
    ['Map', 'Analysis course', 'Practice · Step 6b · Documenting an existing product'],
  ],
] as const;

type PageTop = Readonly<{
  menuBottom: number;
  stripBottom: number;
  crumbTop: number;
  headingTop: number;
}>;
type MarkedItem = Readonly<{ id: string | null; label: string; current: string | null }>;

const clean = (text: string): string => text.replaceAll('\u00a0', ' ').replace(/\s+/gu, ' ').trim();

const readPageTop = (page: Page): Promise<PageTop> =>
  page.evaluate(() => {
    const topOf = (element: Element | null): number => element?.getBoundingClientRect().top ?? -1;
    const bottomOf = (element: Element | null): number => {
      const rect = element?.getBoundingClientRect();
      return rect !== undefined && rect.height > 0 ? rect.bottom : 0;
    };
    return {
      menuBottom: bottomOf(document.querySelector('[data-global-nav]')),
      stripBottom: bottomOf(document.querySelector('.course-route')),
      crumbTop: topOf(document.querySelector('.site-crumbs li')),
      headingTop: topOf(document.querySelector('h1')),
    };
  });

const readCrumbs = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('.site-crumbs li')].map((item) => item.textContent ?? ''),
  );

const readMarkedItems = (page: Page): Promise<MarkedItem[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-global-nav] [data-nav-item][aria-current]')].map(
      (item) => ({
        id: item.getAttribute('data-nav-item'),
        label: item.textContent?.trim() ?? '',
        current: item.getAttribute('aria-current'),
      }),
    ),
  );

await test('page content clears the menu and route strip, and the landing marks its map', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'page-top-');
  for (const width of WIDTHS) {
    await page.setViewport({ width, height: 900 });
    for (const locale of LAYOUT_LOCALES) {
      for (const [kind, path] of LAYOUT_PAGES) {
        await page.goto(`${origin}/${locale}/${path}`, { waitUntil: 'load' });
        await page.waitForSelector('.site-crumbs li');
        const top = await readPageTop(page);
        const barBottom = Math.max(top.menuBottom, top.stripBottom);
        const label = `${locale}/${path} (${kind}) at ${width}px`;
        assert.ok(
          top.crumbTop > barBottom,
          `${label}: crumbs ${top.crumbTop} vs bars ${barBottom}`,
        );
        assert.ok(
          top.headingTop > barBottom,
          `${label}: heading ${top.headingTop} vs bars ${barBottom}`,
        );
      }
    }
  }

  await page.setViewport({ width: 1440, height: 900 });
  for (const [locale, label] of LANDINGS) {
    await page.goto(`${origin}/${locale}/index.html`, { waitUntil: 'load' });
    assert.deepEqual(
      await readMarkedItems(page),
      [{ id: 'map', label, current: 'page' }],
      `${locale} landing marks only the map`,
    );
  }

  for (const [path, section] of SECTION_CRUMBS) {
    await page.goto(`${origin}/en/${path}`, { waitUntil: 'load' });
    await page.waitForSelector('.site-crumbs li');
    const labels = (await readCrumbs(page)).map(clean);
    assert.deepEqual(labels.slice(0, 2), ['Map', section], `${path}: ${labels.join(' → ')}`);
  }
  for (const [path, expected] of UNCHANGED_CRUMBS) {
    await page.goto(`${origin}/en/${path}`, { waitUntil: 'load' });
    await page.waitForSelector('.site-crumbs li');
    const labels = (await readCrumbs(page)).map(clean);
    assert.deepEqual(labels, expected, path);
  }
});
