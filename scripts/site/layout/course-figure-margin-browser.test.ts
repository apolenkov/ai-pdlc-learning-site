import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import type { Page } from 'puppeteer-core';

import { buildLearningSite } from '../build/build-learning-pages.ts';
import { launchTestBrowser, openBuiltSitePage } from '../pages/browser-test-support.ts';

const LANGUAGES = ['ru', 'en', 'he'] as const;

interface LabelBox {
  label: string;
  file: string;
  anchor: string;
  cardWidth: number;
  width: number;
  left: number;
  right: number;
  cardRatio: number;
  availableRatio: number;
  pane: string;
}

const measureLabels = async (page: Page): Promise<LabelBox[]> =>
  page.evaluate(() => {
    const rows: LabelBox[] = [];
    const panels = [...document.querySelectorAll<HTMLElement>('[data-figure-stepper] [data-pane]')];
    const displays = panels.map((panel) => panel.style.display);
    for (const panel of panels) panel.style.display = 'block';
    try {
      for (const svg of document.querySelectorAll<SVGSVGElement>('.course-figure svg')) {
        const pane = svg.closest<HTMLElement>('[data-pane]')?.dataset.pane ?? '';
        const cards = [...svg.querySelectorAll('rect')]
          .map((rect) => (rect as SVGGraphicsElement).getBBox())
          .filter((box) => box.width > 40 && box.height > 24)
          .map((box) => ({ x: box.x, y: box.y, w: box.width, h: box.height }));
        for (const text of svg.querySelectorAll('text')) {
          const label = (text.textContent ?? '').replace(/\s+/gu, ' ').trim();
          if (!label) continue;
          const box = (text as SVGGraphicsElement).getBBox();
          if (!box.width) continue;
          const centerX = box.x + box.width / 2;
          const centerY = box.y + box.height / 2;
          const card = cards
            .filter(
              (candidate) =>
                centerX > candidate.x &&
                centerX < candidate.x + candidate.w &&
                centerY > candidate.y &&
                centerY < candidate.y + candidate.h,
            )
            .sort((a, b) => a.w * a.h - b.w * b.h)[0];
          if (!card) continue;
          const left = box.x - card.x;
          const right = card.x + card.w - (box.x + box.width);
          const anchor = text.getAttribute('text-anchor') ?? '';
          const centered = anchor === 'middle';
          const slack = centered ? Math.min(left, right) : right;
          const available = centered ? card.w : card.x + card.w - box.x;
          rows.push({
            label,
            file: location.pathname.split('/').slice(-3).join('/'),
            anchor,
            cardWidth: Number(card.w.toFixed(1)),
            width: Number(box.width.toFixed(1)),
            left: Number(left.toFixed(1)),
            right: Number(right.toFixed(1)),
            cardRatio: slack / card.w,
            availableRatio: slack / available,
            pane,
          });
        }
      }
    } finally {
      panels.forEach((panel, index) => {
        panel.style.display = displays[index] ?? '';
      });
    }
    return rows;
  });

await test('every figure label keeps at least 10% width slack in Arial', async (t) => {
  const siteDir = await mkdtemp(join(tmpdir(), 'course-figure-margin-'));
  t.after(() => rm(siteDir, { recursive: true, force: true }));
  await buildLearningSite(siteDir);
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  for (const language of LANGUAGES) {
    const guides = join(siteDir, language, 'guides');
    const files = (await readdir(guides)).filter((file) => file.endsWith('.html'));
    let measured = 0;
    const narrow: string[] = [];
    const panes = new Set<string>();
    for (const file of files) {
      await page.goto(pathToFileURL(join(guides, file)).href, { waitUntil: 'load' });
      await page.evaluate(() => {
        document.documentElement.style.setProperty('--course-font-body', 'Arial');
        document.documentElement.style.setProperty('--course-font-mono', '"Courier New"');
      });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const rows = await measureLabels(page);
      measured += rows.length;
      for (const row of rows) {
        if (row.pane) panes.add(row.pane);
        if (row.cardRatio < 0.1 || row.availableRatio < 0.1)
          narrow.push(
            `${language}/guides/${file}: ${JSON.stringify(row.label)} card=${(row.cardRatio * 100).toFixed(1)}% avail=${(row.availableRatio * 100).toFixed(1)}% (w=${row.width} card=${row.cardWidth} anchor=${row.anchor || 'start'} pane=${row.pane || '-'})`,
          );
      }
    }
    assert.ok(measured > 100, `${language}: labels were measured (${measured})`);
    assert.ok(panes.size > 1, `${language}: stepper panels were measured`);
    assert.deepEqual(
      narrow.slice(0, 20),
      [],
      `${language}: ${narrow.length} labels have less than 10% width slack`,
    );
  }
});

/** Phone views that are cut, scroll sideways, have letters under 12px or stand beside their picture. */
const unreadableFlows = (page: Page): Promise<string[]> =>
  page.$$eval('.course-figure__flow', (flows) =>
    flows
      .filter((flow) => {
        const picture = flow.previousElementSibling;
        const texts = [...flow.querySelectorAll('strong, span, code')];
        return (
          getComputedStyle(flow).display !== 'grid' ||
          (picture !== null && getComputedStyle(picture).display !== 'none') ||
          flow.getBoundingClientRect().right > innerWidth ||
          flow.getBoundingClientRect().left < 0 ||
          [flow, ...flow.querySelectorAll('li, .course-figure__card')].some(
            (box) => box.scrollWidth > box.clientWidth + 1,
          ) ||
          texts.some((text) => Number.parseFloat(getComputedStyle(text).fontSize) < 12)
        );
      })
      .map((flow) => flow.id),
  );

const PHONES = [
  { width: 390, scale: '100%' },
  { width: 360, scale: '160%' },
] as const;

await test('the phone view of a diagram fits the screen, with enlarged text too', async (t) => {
  const siteDir = await mkdtemp(join(tmpdir(), 'course-figure-phone-'));
  t.after(() => rm(siteDir, { recursive: true, force: true }));
  await buildLearningSite(siteDir);
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const pages = (await readdir(siteDir, { recursive: true })).filter((file) =>
    /^(?:ru|en|he)\/guides\/[^/]+\.html$/u.test(file),
  );
  let measured = 0;
  for (const file of pages) {
    await page.goto(pathToFileURL(join(siteDir, file)).href, { waitUntil: 'load' });
    measured += await page.$$eval('.course-figure__flow', (flows) => flows.length);
    for (const { width, scale } of PHONES) {
      await page.setViewport({ width, height: 900 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, scale);
      assert.deepEqual(await unreadableFlows(page), [], `${width}px ${scale} ${file}`);
    }
  }
  assert.ok(measured > 0, 'the phone views are found');
});

/** What a wide screen shows of a diagram: its two views and the left edges of the first two cards. */
const wideView = (page: Page) =>
  page.$eval('svg[aria-labelledby^="legacy-entry-t"]', (svg) => {
    const list = document.querySelector('#legacy-entry-t-flow');
    const [first, second] = [...svg.querySelectorAll('g')].map(
      (card) => card.getBoundingClientRect().left,
    );
    return {
      picture: svg.getBoundingClientRect().width > 0,
      list: list !== null && getComputedStyle(list).display !== 'none',
      firstIsOnTheRight: first !== undefined && second !== undefined && first > second,
      firstIsOnTheLeft: first !== undefined && second !== undefined && first < second,
    };
  });

await test('a wide screen shows the picture, from right to left in Hebrew', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-figure-wide-');
  for (const language of LANGUAGES)
    for (const width of [1440, 1024]) {
      await page.setViewport({ width, height: 900 });
      await page.goto(`${origin}/${language}/guides/s4b-legacy.html`, { waitUntil: 'load' });
      assert.deepEqual(
        await wideView(page),
        {
          picture: true,
          list: false,
          firstIsOnTheRight: language === 'he',
          firstIsOnTheLeft: language !== 'he',
        },
        `${language} ${width}px`,
      );
    }
});

await test('a card picked on a phone brings its description to the screen', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-figure-pick-');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  for (const { width, scale } of PHONES) {
    await page.setViewport({ width, height: 844 });
    await page.goto(`${origin}/ru/guides/p1-zachem.html`, { waitUntil: 'load' });
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, scale);
    await page.click('#rm-t-flow [data-pick="an"]');
    const panel = await page.$eval('#block0-role-pane-an', (pane) => {
      const { top, bottom } = pane.getBoundingClientRect();
      return { open: !pane.hasAttribute('hidden'), top, bottom, screen: innerHeight };
    });
    assert.ok(panel.open, `${width}px: the description is open`);
    assert.ok(
      panel.top >= 0 && panel.top < panel.screen && panel.bottom <= panel.screen + 1,
      `${width}px ${scale}: ${JSON.stringify(panel)}`,
    );
  }
});

await test('no diagram of the Git lesson hides a part of itself on a computer', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-figure-fit-');
  await page.setViewport({ width: 1440, height: 900 });
  for (const language of LANGUAGES) {
    await page.goto(`${origin}/${language}/guides/p2-git.html`, { waitUntil: 'load' });
    const hidden = await page.$$eval('main details', (folds) => {
      for (const fold of folds) fold.setAttribute('open', '');
      return [...document.querySelectorAll('.course-figure__viewport')]
        .map((view) => view.scrollWidth - view.clientWidth)
        .filter((overflow) => overflow > 1);
    });
    assert.deepEqual(hidden, [], language);
  }
});

await test('the skip link of the presentation stands above the menu', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'deck-skip-link-');
  for (const language of LANGUAGES)
    for (const width of [1440, 320]) {
      await page.setViewport({ width, height: 900 });
      await page.goto(`${origin}/${language}/analytics-process-sdd.html`, { waitUntil: 'load' });
      await page.focus('.skip-link');
      const onTop = await page.$eval('.skip-link', (link) => {
        const { left, top, width: wide, height } = link.getBoundingClientRect();
        return document.elementFromPoint(left + wide / 2, top + height / 2) === link;
      });
      assert.ok(onTop, `${language} ${width}px`);
    }
});

/** Pairs of neighbouring parts on one line of the phone view: how many there are and which go from left to right. */
const partOrder = (page: Page): Promise<{ pairs: number; reversed: string[] }> =>
  page.$$eval('.course-figure__flow [dir="rtl"]', (lines) => {
    const boxOf = (part: Element): DOMRect => {
      const range = document.createRange();
      range.selectNodeContents(part);
      return range.getBoundingClientRect();
    };
    const middle = ({ top, bottom }: DOMRect): number => (top + bottom) / 2;
    const pairs = lines.flatMap((line) => {
      const parts = [...line.children].filter((part) => part.matches('span, code'));
      return parts.flatMap((part, index) => {
        const next = parts[index + 1];
        return next ? [{ text: line.textContent, first: boxOf(part), second: boxOf(next) }] : [];
      });
    });
    const onOneLine = pairs.filter(
      ({ first, second }) => first.width > 0 && Math.abs(middle(first) - middle(second)) < 6,
    );
    return {
      pairs: onOneLine.length,
      reversed: onOneLine
        .filter(({ first, second }) => second.right > first.left + 1)
        .map(({ text }) => text),
    };
  });

await test('the parts of a Hebrew line on a phone follow each other from right to left', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-figure-hebrew-');
  await page.setViewport({ width: 360, height: 900 });
  for (const lesson of ['t1-testing', 'p1-zachem', 's3-openspec', 's4-product']) {
    await page.goto(`${origin}/he/guides/${lesson}.html`, { waitUntil: 'load' });
    await page.$$eval('main details', (folds) => {
      for (const fold of folds) fold.setAttribute('open', '');
    });
    const { pairs, reversed } = await partOrder(page);
    assert.ok(pairs > 0, `${lesson}: lines of several parts are found`);
    assert.deepEqual(reversed, [], lesson);
  }
});

await test('the folder “.git/” in a Hebrew line has its dot on the left', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-figure-path-');
  await page.setViewport({ width: 360, height: 900 });
  await page.goto(`${origin}/he/guides/p2-git.html`, { waitUntil: 'load' });
  const lefts = await page.$eval('#course0a-hist1-t-flow', (flow) => {
    const texts = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
    let node = texts.nextNode();
    while (node && !node.textContent?.includes('.git/')) node = texts.nextNode();
    if (!node) return [];
    const label = node;
    const start = label.textContent?.indexOf('.git/') ?? 0;
    return Array.from({ length: '.git/'.length }, (_sign, index) => {
      const range = document.createRange();
      range.setStart(label, start + index);
      range.setEnd(label, start + index + 1);
      return range.getBoundingClientRect().left;
    });
  });
  assert.equal(lefts.length, '.git/'.length, 'the folder is found');
  assert.ok(
    lefts.every((left, index) => index === 0 || left > (lefts[index - 1] ?? left)),
    `from left to right: ${lefts.join(', ')}`,
  );
});
