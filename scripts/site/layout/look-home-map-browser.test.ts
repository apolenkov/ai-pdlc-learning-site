import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

type PageMetrics = Readonly<{
  direction: string;
  h1Size: number;
  h1Top: number;
  goal: string;
  primaryCount: number;
  primaryHref: string | null;
  primaryBackground: string | null;
  preparationHref: string | null;
  posterBackground: string | null;
  overflow: number;
}>;

const POSTER_GOLD = 'rgb(255, 217, 138)';

const readMetrics = (page: Page): Promise<PageMetrics> =>
  page.evaluate(() => {
    const h1 = document.querySelector<HTMLElement>('h1');
    const poster = document.querySelector<HTMLElement>('.poster');
    const primary = document.querySelector<HTMLAnchorElement>('.btn--primary');
    const preparation = document.querySelector<HTMLAnchorElement>('.head__first a');
    const primaryButtons = [...document.querySelectorAll<HTMLElement>('.btn--primary')];
    const goal = document.querySelector('.head__goal');
    if (!h1) throw new Error('No h1');
    const style = getComputedStyle(h1);
    return {
      direction: getComputedStyle(document.documentElement).direction,
      h1Size: Number.parseFloat(style.fontSize),
      h1Top: h1.getBoundingClientRect().top,
      goal: (goal?.textContent ?? '').trim(),
      primaryCount: primaryButtons.filter(
        (button) => button.getBoundingClientRect().width > 0 && button.checkVisibility(),
      ).length,
      primaryHref: primary?.getAttribute('href') ?? null,
      primaryBackground: primary ? getComputedStyle(primary).backgroundColor : null,
      preparationHref: preparation?.getAttribute('href') ?? null,
      posterBackground: poster ? getComputedStyle(poster).backgroundColor : null,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

const waitForLoad = async (page: Page, url: string): Promise<void> => {
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
};

await test('the landing poster has the dark surface and one gold primary action', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-home-');
  const expected = new Map([
    [390, 30],
    [1024, 56],
    [1440, 56],
  ]);
  for (const [width, size] of expected) {
    await page.setViewport({ width, height: 900 });
    await waitForLoad(page, `${origin}/en/index.html`);
    const metrics = await readMetrics(page);
    assert.equal(metrics.posterBackground, 'rgb(23, 43, 38)', `${width}: dark poster`);
    assert.equal(metrics.h1Size, size, `${width}: landing h1 size`);
    assert.equal(metrics.primaryCount, 1, `${width}: one filled action on the screen`);
    assert.equal(metrics.primaryBackground, POSTER_GOLD, `${width}: gold action`);
    assert.ok(metrics.primaryHref?.endsWith('guides/preparation.html'), `${width}: start course`);
    assert.ok(metrics.overflow <= 1, `${width}: no horizontal scroll`);
    const scrollHint = await page.evaluate(
      () =>
        document.querySelector('.route-scroll-hint') !== null ||
        document.body.textContent.includes('Scroll horizontally to see every stage'),
    );
    assert.equal(scrollHint, false, `${width}: no horizontal scroll hint`);
  }
});

/** Every page with a list of lessons: its address, its first lesson and the link of the line under the button. */
const LESSON_PAGES = [
  ['guides/preparation.html', 'p1-zachem.html', null],
  ['guides/intent.html', 'i1-effect.html', 'preparation.html'],
  ['guides/index.html', 's1-git.html', 'preparation.html'],
] as const;

/** The h1 size a lesson page promises at a viewport width. */
const mapHeadingSize = (width: number): number => {
  if (width >= 1024) return 40;
  return width >= 480 ? 30 : 24;
};

interface MapView {
  readonly page: Page;
  readonly origin: string;
  readonly path: string;
  readonly start: string;
  readonly preparation: string | null;
  readonly locale: string;
  readonly width: number;
}

/** One lesson page at one locale and width: its head has one primary action and the right h1 size. */
const assertMapView = async (view: MapView): Promise<void> => {
  const { page, origin, path, start, preparation, locale, width } = view;
  await page.setViewport({ width, height: 900 });
  await waitForLoad(page, `${origin}/${locale}/${path}`);
  const metrics = await readMetrics(page);
  const label = `${locale}/${path} at ${width}`;
  assert.equal(metrics.h1Size, mapHeadingSize(width), `${label}: map h1 size`);
  assert.ok(metrics.h1Top > 0, `${label}: heading is rendered`);
  assert.ok(metrics.goal.length > 20, `${label}: goal paragraph`);
  assert.equal(metrics.primaryCount, 1, `${label}: one filled action`);
  assert.equal(metrics.primaryHref, start, `${label}: the first lesson of the page`);
  assert.equal(metrics.preparationHref, preparation, `${label}: the line under the button`);
  assert.ok(metrics.overflow <= 1, `${label}: no horizontal scroll`);
};

await test('the pages with lessons have a head, one primary action and uniform rows', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-map-');
  for (const [path, start, preparation] of LESSON_PAGES) {
    const views = ['en', 'ru', 'he'].flatMap((locale) =>
      [390, 1024, 1440].map((width) => ({ locale, width })),
    );
    for (const { locale, width } of views)
      await assertMapView({ page, origin, path, start, preparation, locale, width });
    await page.setViewport({ width: 1440, height: 900 });
    await waitForLoad(page, `${origin}/en/${path}`);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#course-map [data-route-id]')].map((row) => ({
        mark: row.querySelectorAll('.course-map__mark').length,
        body: row.querySelectorAll('.course-map__body').length,
        needs: row.querySelectorAll('.course-map__needs').length,
        passed: row.querySelectorAll('.course-map__passed').length,
        title: row.querySelector('h3 a') !== null,
      })),
    );
    assert.ok(rows.length > 0, `${path}: route rows`);
    for (const row of rows)
      assert.deepEqual(row, { mark: 1, body: 1, needs: 1, passed: 1, title: true }, path);
  }
});

await test('the Hebrew map mirrors the head and the route rows', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-rtl-');
  await page.setViewport({ width: 1440, height: 900 });
  await waitForLoad(page, `${origin}/he/guides/index.html`);
  const placement = await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('#course-map [data-route-id]');
    const mark = row?.querySelector<HTMLElement>('.course-map__mark');
    const body = row?.querySelector<HTMLElement>('.course-map__body');
    if (!row || !mark || !body) throw new Error('No map row');
    const markBox = mark.getBoundingClientRect();
    const bodyBox = body.getBoundingClientRect();
    return {
      direction: getComputedStyle(document.documentElement).direction,
      markOnRight: markBox.left > bodyBox.left,
      markRight: markBox.right,
      bodyLeft: bodyBox.left,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  assert.equal(placement.direction, 'rtl');
  assert.equal(placement.markOnRight, true, 'the marker follows the start edge in RTL');
  assert.ok(placement.markRight > placement.bodyLeft, 'marker and text do not overlap');
  assert.ok(placement.overflow <= 1, 'Hebrew page does not scroll sideways');
});

await test('the passed sign is localized and announced on both maps', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-passed-');
  const cases: readonly (readonly [string, string, string])[] = [
    ['en', 'guides/index.html', 'Passed'],
    ['ru', 'guides/index.html', 'Пройден'],
    ['he', 'guides/index.html', 'הושלם'],
    ['en', 'guides/intent.html', 'Passed'],
    ['ru', 'guides/intent.html', 'Пройден'],
    ['he', 'guides/intent.html', 'הושלם'],
  ];
  for (const [locale, path, text] of cases) {
    await page.setViewport({ width: 1024, height: 900 });
    await waitForLoad(page, `${origin}/${locale}/${path}`);
    const result = await page.evaluate(() => {
      const row = document.querySelector<HTMLElement>('#course-map [data-route-id]');
      if (!row) throw new Error('No map row');
      const sign = row.querySelector<HTMLElement>('.course-map__passed');
      const shown = () => (sign ? getComputedStyle(sign).display !== 'none' : false);
      const hiddenBefore = shown();
      row.setAttribute('data-passed', 'false');
      const falseShown = shown();
      row.setAttribute('data-passed', '');
      return {
        hiddenBefore,
        falseShown,
        visible: shown(),
        check: sign?.querySelector('svg')?.checkVisibility() ?? false,
        text: sign?.querySelector('.course-map__sr')?.textContent.trim() ?? '',
      };
    });
    assert.equal(result.hiddenBefore, false, `${locale}/${path}: hidden before`);
    assert.equal(result.falseShown, false, `${locale}/${path}: hidden for data-passed=false`);
    assert.equal(result.visible, true, `${locale}/${path}: visible after data-passed`);
    assert.equal(result.check, true, `${locale}/${path}: check mark`);
    assert.equal(result.text, text, `${locale}/${path}: screen-reader text`);
  }
});

await test('what a lesson needs stands beside its name on a wide screen and under it on a phone', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-layout-');
  for (const width of [1440, 1024, 390]) {
    await page.setViewport({ width, height: 900 });
    await waitForLoad(page, `${origin}/en/guides/index.html`);
    const layout = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('.course-map__body');
      const needs = document.querySelector<HTMLElement>('.course-map__needs');
      if (!body || !needs) throw new Error('Map row is incomplete');
      const bodyBox = body.getBoundingClientRect();
      const needsBox = needs.getBoundingClientRect();
      return {
        beside: needsBox.left >= bodyBox.right - 1 && needsBox.top < bodyBox.bottom,
        under: needsBox.top >= bodyBox.bottom - 1 && Math.abs(needsBox.left - bodyBox.left) < 2,
      };
    });
    const wide = width >= 1024;
    assert.deepEqual(layout, { beside: wide, under: !wide }, `${width}`);
  }
});

await test('the progress is one closed flat line under the lessons, and the page fits a screen and a half', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-flat-');
  await page.setViewport({ width: 1440, height: 900 });
  for (const path of ['guides/intent.html', 'guides/index.html']) {
    await waitForLoad(page, `${origin}/en/${path}`);
    const view = await page.evaluate(() => ({
      folds: [...document.querySelectorAll<HTMLDetailsElement>('.map-fold')].map((fold) => {
        const style = getComputedStyle(fold);
        return [fold.open, style.borderRadius, style.backgroundColor];
      }),
      background: getComputedStyle(document.body).backgroundImage,
      height: document.documentElement.scrollHeight,
    }));
    assert.deepEqual(view.folds, [[false, '0px', 'rgba(0, 0, 0, 0)']], path);
    assert.equal(view.background, 'none', `${path}: even background`);
    assert.ok(view.height <= 900 * 1.5, `${path}: ${view.height}px`);
  }
});
