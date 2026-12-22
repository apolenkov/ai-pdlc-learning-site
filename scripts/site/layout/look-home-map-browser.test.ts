import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../../lib/browser-test-support.ts';

type PageMetrics = Readonly<{
  direction: string;
  h1Size: number;
  h1Top: number;
  goal: string;
  primaryCount: number;
  primaryHref: string | null;
  primaryBackground: string | null;
  secondaryHref: string | null;
  posterBackground: string | null;
  overflow: number;
  legendText: string;
}>;

const POSTER_GOLD = 'rgb(255, 217, 138)';

const readMetrics = (page: Page): Promise<PageMetrics> =>
  page.evaluate(() => {
    const h1 = document.querySelector<HTMLElement>('h1');
    const poster = document.querySelector<HTMLElement>('.poster');
    const primary = document.querySelector<HTMLAnchorElement>('.btn--primary');
    const secondary = document.querySelector<HTMLAnchorElement>('.btn--secondary');
    const primaryButtons = [...document.querySelectorAll<HTMLElement>('.btn--primary')];
    const goal = document.querySelector('.head__goal');
    const legend = document.querySelector('.map-howto__legend');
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
      secondaryHref: secondary?.getAttribute('href') ?? null,
      posterBackground: poster ? getComputedStyle(poster).backgroundColor : null,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      legendText: (legend?.textContent ?? '').replace(/\s+/gu, ' '),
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
    assert.ok(metrics.primaryHref?.endsWith('guides/p1-zachem.html'), `${width}: start course`);
    assert.ok(metrics.overflow <= 1, `${width}: no horizontal scroll`);
    const scrollHint = await page.evaluate(
      () =>
        document.querySelector('.route-scroll-hint') !== null ||
        (document.body.textContent ?? '').includes('Scroll horizontally to see every stage'),
    );
    assert.equal(scrollHint, false, `${width}: no horizontal scroll hint`);
  }
});

await test('both maps have a head, one primary action and uniform route rows', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-map-');
  for (const path of ['guides/index.html', 'guides/intent.html']) {
    for (const locale of ['en', 'ru', 'he']) {
      for (const width of [390, 1024, 1440]) {
        await page.setViewport({ width, height: 900 });
        await waitForLoad(page, `${origin}/${locale}/${path}`);
        const metrics = await readMetrics(page);
        const h1Size = width >= 1024 ? 40 : width >= 480 ? 30 : 24;
        const label = `${locale}/${path} at ${width}`;
        assert.equal(metrics.h1Size, h1Size, `${label}: map h1 size`);
        assert.ok(metrics.h1Top > 0, `${label}: heading is rendered`);
        assert.ok(metrics.goal.length > 20, `${label}: goal paragraph`);
        assert.equal(metrics.primaryCount, 1, `${label}: one filled action`);
        assert.ok(metrics.primaryHref?.endsWith('p1-zachem.html'), `${label}: preparation first`);
        assert.ok(metrics.secondaryHref?.endsWith('s1-git.html'), `${label}: stage 02 step 1`);
        assert.ok(metrics.legendText.length > 0, `${label}: legend is present`);
        assert.equal(metrics.legendText.includes('Та же линия'), false, `${label}: no legend line`);
        assert.equal(metrics.legendText.includes('The same'), false, `${label}: no legend line`);
        assert.ok(metrics.overflow <= 1, `${label}: no horizontal scroll`);
      }
    }
    await page.setViewport({ width: 1440, height: 900 });
    await waitForLoad(page, `${origin}/en/${path}`);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#course-map [data-route-id]')].map((row) => ({
        mark: row.querySelectorAll('.course-map__mark').length,
        body: row.querySelectorAll('.course-map__body').length,
        meta: row.querySelectorAll('.course-map__meta').length,
        passed: row.querySelectorAll('.course-map__passed').length,
        title: row.querySelector('h4 a') !== null,
      })),
    );
    assert.ok(rows.length > 0, `${path}: route rows`);
    for (const row of rows)
      assert.deepEqual(row, { mark: 1, body: 1, meta: 1, passed: 1, title: true }, path);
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
        text: sign?.querySelector('.course-map__sr')?.textContent?.trim() ?? '',
      };
    });
    assert.equal(result.hiddenBefore, false, `${locale}/${path}: hidden before`);
    assert.equal(result.falseShown, false, `${locale}/${path}: hidden for data-passed=false`);
    assert.equal(result.visible, true, `${locale}/${path}: visible after data-passed`);
    assert.equal(result.check, true, `${locale}/${path}: check mark`);
    assert.equal(result.text, text, `${locale}/${path}: screen-reader text`);
  }
});

await test('the analysis map keeps its head facts and help steps responsive', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-layout-');
  for (const width of [1440, 1024, 390]) {
    await page.setViewport({ width, height: 900 });
    await waitForLoad(page, `${origin}/en/guides/index.html`);
    const layout = await page.evaluate(() => {
      const facts = document.querySelector<HTMLElement>('.head .facts');
      const body = document.querySelector<HTMLElement>('.head__body');
      const steps = [
        ...document.querySelectorAll<HTMLElement>('#how-to-use-map .map-howto__steps > li'),
      ].slice(0, 2);
      if (!facts || !body || steps.length < 2) throw new Error('Map layout is incomplete');
      const factsBox = facts.getBoundingClientRect();
      const bodyBox = body.getBoundingClientRect();
      const [first, second] = steps.map((step) => step.getBoundingClientRect());
      if (!first || !second) throw new Error('Map help has too few steps');
      return {
        factsRight: factsBox.right,
        factsTop: factsBox.top,
        bodyLeft: bodyBox.left,
        bodyBottom: bodyBox.bottom,
        firstX: first.x,
        firstY: first.y,
        secondX: second.x,
        secondY: second.y,
      };
    });
    if (width >= 1280) {
      assert.ok(
        layout.factsRight <= layout.bodyLeft + 1,
        `${width}: head facts sit in the side column`,
      );
    } else {
      assert.ok(
        layout.factsTop >= layout.bodyBottom - 1,
        `${width}: head facts sit under the heading`,
      );
    }
    if (width >= 760) {
      assert.ok(
        Math.abs(layout.firstY - layout.secondY) < 2 && layout.secondX > layout.firstX + 20,
        `${width}: help steps sit in two columns`,
      );
    } else {
      assert.ok(
        layout.secondY > layout.firstY && Math.abs(layout.secondX - layout.firstX) < 2,
        `${width}: help steps stack in one column`,
      );
    }
  }
});

await test('the hub head facts and lower blocks read as flat text', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'look-flat-');
  await page.setViewport({ width: 1440, height: 900 });
  await waitForLoad(page, `${origin}/en/guides/index.html`);
  const flat = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('.route-board .route-card');
    const toolsNext = card?.querySelector<HTMLElement>('.route-tools + p');
    const list = document.querySelector<HTMLElement>('#implementation ol');
    const facts = [...document.querySelectorAll<HTMLElement>('.head .facts dt')];
    if (!card || !toolsNext || !list || facts.length < 2)
      throw new Error('Hub layout is incomplete');
    const cardStyle = getComputedStyle(card);
    const toolsStyle = getComputedStyle(toolsNext);
    const listStyle = getComputedStyle(list);
    return {
      cardDisplay: cardStyle.display,
      cardRadius: cardStyle.borderRadius,
      cardBackground: cardStyle.backgroundColor,
      toolsGap: Number.parseFloat(toolsStyle.marginBlockStart),
      listDisplay: listStyle.display,
      listStyle: listStyle.listStyleType,
      factLabels: facts.map((item) => (item.textContent ?? '').trim()),
    };
  });
  assert.equal(flat.cardDisplay, 'block');
  assert.equal(flat.cardRadius, '0px');
  assert.equal(flat.cardBackground, 'rgba(0, 0, 0, 0)');
  assert.ok(flat.toolsGap >= 8, 'tool chips keep a gap to the result paragraph');
  assert.equal(flat.listDisplay, 'block');
  assert.equal(flat.listStyle, 'decimal');
  assert.equal(flat.factLabels.length, 2);
  assert.ok(flat.factLabels.every((label) => label.length > 4));
});
