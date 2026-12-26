// Neighbouring elements must not glue: the gap check of standards/layout-gaps.ts runs over the built
// site pages of all three locales at 360, 768, 1440 and 360 with the font at 160 %. The page set mirrors
// what a person opens first: the home map, the course route, a guide, a stage, a lesson, a maturity map.
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  checkGaps,
  checkLayoutGaps,
  type GapException,
  type GapPage,
} from '../../../standards/layout-gaps.ts';
import {
  launchTestBrowser,
  openBuiltSitePage,
  waitForPaint,
} from '../pages/browser-test-support.ts';

/** Main pages: home and PDLC map, route, guide, stage, lesson, maturity map. */
const PAGES = [
  ['analytics-process-sdd.html', 'presentation'],
  ['corporate-resources.html', 'resource directory'],
  ['glossary.html', 'filtered glossary'],
  ['harness-levels.html', 'stage list'],
  ['reading.html', 'reading list'],
  ['roles.html', 'role cards'],
  ['guides/p1-zachem.html', 'process table with links'],
  ['guides/o1-observation.html', 'route finale'],
  ['guides/s2-review.html', 'review mockup'],
  ['guides/s3-openspec.html', 'variant instructions'],
  ['guides/s4-product.html', 'role panels and tables'],
  ['index.html', 'home and PDLC map'],
  ['guides/index.html', 'the course route'],
  ['guides/preparation.html', 'the preparation guide'],
  ['guides/intent.html', 'one stage'],
  ['guides/i1-effect.html', 'one lesson'],
  ['guides/p2-git.html', 'Git lesson'],
  ['guides/d1-delivery.html', 'delivery lesson'],
  ['guides/s4b-legacy.html', 'legacy lesson'],
  ['intent-maturity-map.html', 'one maturity map'],
] as const;

/**
 * Exceptions: controls whose parts touch on purpose. Keyed by page path.
 * Every selector must close at least one finding on every checked screen of its page,
 * otherwise the gap check itself reports it, so each entry is only listed where it lives.
 */
const EXCEPTIONS: Readonly<Record<string, readonly GapException[]>> = {
  'index.html': [],
  'guides/index.html': [
    {
      selector: '.part-switch > *',
      reason:
        'The segmented switch «Карта | Этапы | Подготовка» is one control: its segments share borders on purpose.',
    },
  ],
  'guides/preparation.html': [],
  'guides/intent.html': [
    {
      selector: '.part-switch > *',
      reason:
        'The segmented switch «Обучение | Уровень зрелости» is one control: its segments share borders on purpose.',
    },
  ],
  'intent-maturity-map.html': [
    {
      selector: '.part-switch > *, .site-crumbs li, .site-crumbs li a',
      reason:
        'The segmented switch «Обучение | Уровень зрелости» and the crumb line are header controls whose parts touch on purpose.',
    },
  ],
};

/** Puppeteer speaks setViewport, the gap check asks for setViewportSize; the paint wait keeps
 * rects honest after a resize because the site moves elements with short transitions. */
const gapDriver = (page: Page): GapPage => ({
  evaluate: (script: string): Promise<unknown> => page.evaluate(script),
  setViewportSize: async (size) => {
    await page.setViewport(size);
    await waitForPaint(page);
  },
});

const waitForLoad = async (page: Page, url: string): Promise<void> => {
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
};

/** A flat page made from a string, measured at the current viewport: the pinned-rule samples. */
const sampleIssues = async (page: Page, body: string): Promise<string[]> => {
  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8"><title>sample</title></head><body>${body}</body></html>`,
  );
  await waitForPaint(page);
  return checkGaps(gapDriver(page), []);
};

await test('the gap rule keeps its teeth on glued samples', async (t) => {
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 800 });

  await t.test('two buttons with a 0 gap inside one sticky bar are red', async () => {
    const found = await sampleIssues(
      page,
      '<header style="position: sticky; top: 0; background: #fff">' +
        '<button style="width: 80px; height: 40px">One</button><button style="width: 80px; height: 40px">Two</button>' +
        '</header><p style="margin: 16px 0 0">The content keeps its distance below the bar.</p>',
    );
    assert.equal(found.length, 1, `expected the button pair only:\n${found.join('\n')}`);
    assert.match(found[0] ?? '', /button.*button/u);
    assert.match(found[0] ?? '', /: 0 px, min 8 px$/u);
  });

  await t.test('two neighbouring sticky bars are green', async () => {
    const found = await sampleIssues(
      page,
      '<section style="position: sticky; top: 0; height: 40px; background: #eee">First bar</section>' +
        '<section style="position: sticky; top: 40px; height: 40px; background: #ddd">Second bar</section>',
    );
    assert.deepEqual(found, []);
  });

  await t.test('two overlapping sticky bars are red', async () => {
    const found = await sampleIssues(
      page,
      '<section style="position: sticky; top: 0; height: 40px; background: #eee">First bar</section>' +
        '<section style="position: sticky; top: 0; height: 40px; margin-top: -20px; background: #ddd">Second bar</section>',
    );
    assert.equal(found.length, 1, `expected the bar pair only:\n${found.join('\n')}`);
    assert.match(found[0] ?? '', /section.*section.*: overlap 20 px$/u);
  });

  await t.test('a sticky bar that covers another one whole is red', async () => {
    const found = await sampleIssues(
      page,
      '<section style="position: sticky; top: 0; height: 60px; background: #eee">First bar</section>' +
        '<section style="position: sticky; top: 0; height: 40px; margin-top: -50px; background: #ddd">Second bar</section>',
    );
    assert.equal(found.length, 1, `expected the bar pair only:\n${found.join('\n')}`);
    assert.match(found[0] ?? '', /: overlap 40 px$/u);
  });

  await t.test('a sticky side column glued to a sticky bar is red', async () => {
    const found = await sampleIssues(
      page,
      '<section style="position: sticky; top: 0; height: 40px; background: #eee">Bar</section>' +
        '<nav style="position: sticky; top: 40px; width: 232px; height: 200px">Contents</nav>',
    );
    assert.equal(found.length, 1, `expected the bar and the column only:\n${found.join('\n')}`);
    assert.match(found[0] ?? '', /section.*nav.*: 0 px, min 16 px$/u);
  });

  await t.test('a closed details with long text is green', async () => {
    const found = await sampleIssues(
      page,
      '<details><summary>A long chapter</summary>' +
        `<p style="margin: 0">${'Long hidden text. '.repeat(60)}</p></details>` +
        '<p style="margin: 8px 0 0">The paragraph below keeps its 8 px under the caption.</p>',
    );
    assert.deepEqual(found, []);
  });

  await t.test('two plain blocks with a 0 gap are red', async () => {
    const found = await sampleIssues(
      page,
      '<section style="height: 30px">One block</section><section style="height: 30px">Two blocks touch</section>',
    );
    assert.equal(found.length, 1, `expected the block pair only:\n${found.join('\n')}`);
    assert.match(found[0] ?? '', /: 0 px, min 16 px$/u);
  });

  await t.test('a sticky bar stuck over the text after a scroll is still green', async () => {
    const long = Array.from(
      { length: 40 },
      (_unused, index) => `<p>Line ${index + 1} of the long page text.</p>`,
    ).join('');
    const found = await sampleIssues(
      page,
      '<header style="position: sticky; top: 0; height: 40px; background: #fff">Sticky bar</header>' +
        long,
    );
    assert.deepEqual(found, []);
    await page.evaluate('window.scrollTo(0, 2000)');
    await waitForPaint(page);
    assert.deepEqual(await checkGaps(gapDriver(page), []), [], 'the check measures at scroll 0');
  });
});

await test('neighbouring elements keep a gap on every main page', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'gaps-');
  const found: string[] = [];
  for (const locale of ['ru', 'en', 'he']) {
    for (const [path, what] of PAGES) {
      await waitForLoad(page, `${origin}/${locale}/${path}`);
      const driver = gapDriver(page);
      const issues = await checkLayoutGaps(
        {
          ...driver,
          evaluate: async (script) => {
            const result = await driver.evaluate(script);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            );
            if (overflow > 0) found.push(`${locale}/${path}: horizontal overflow of ${overflow}px`);
            return result;
          },
        },
        EXCEPTIONS[path] ?? [],
      );
      await checkPhoneTable(page, path);
      found.push(...issues.map((one) => `${locale}/${path} (${what}): ${one}`));
    }
  }
  assert.deepEqual(found, [], `${found.length} glued pair(s):\n${found.join('\n')}`);
});

await test('a scroll container owns clipped rows but adjacent rows still need a gap', async (t) => {
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const rows =
    '<p style="height:24px;margin:0">First</p><p style="height:24px;margin:0">Second</p>';
  for (const height of [20, 32]) {
    const found = await sampleIssues(
      page,
      `<nav style="overflow:auto;height:${height}px">${rows}</nav>`,
    );
    assert.equal(found.length, 1, found.join('\n'));
    assert.match(found[0] ?? '', /First.*Second.*0 px, min 8 px/u);
  }
});

const landmarks = (page: Page) =>
  page.evaluate(() =>
    ['.site-topbar', '.course-route', 'h1'].map((selector) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(selector);
      const box = element.getBoundingClientRect();
      const start = document.dir === 'rtl' ? box.right : box.left;
      return {
        selector,
        start: Math.round(start),
        top: Math.round(box.top),
        barHeight: selector === 'h1' ? null : box.height,
      };
    }),
  );

const stageReference = (
  width: number,
  visit: (name: string) => ReturnType<typeof landmarks>,
  baseline: Awaited<ReturnType<typeof landmarks>>,
) => (width === 360 ? visit('o1-observation') : baseline);

await test('lesson navigation holds the menu and heading in place', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-position-');
  for (const locale of ['ru', 'en', 'he']) {
    for (const width of [1440, 768, 360]) {
      await page.setViewport({ width, height: 800 });
      const visit = async (name: string) => {
        await page.goto(`${origin}/${locale}/guides/${name}.html`);
        await page.evaluate(() => document.fonts.ready);
        await waitForPaint(page);
        return landmarks(page);
      };
      const baseline = await visit('i1-effect');
      const reference = await stageReference(width, visit, baseline);
      const delivery = await visit('d1-delivery');
      assert.deepEqual(delivery, reference, `delivery in ${locale} at ${width}px`);
      const current = await visit('p2-git');
      assert.equal(current.find((item) => item.selector === '.course-route')?.barHeight, 48);
      assert.deepEqual(current, baseline, `${locale} at ${width}px`);
      await page.addStyleTag({ content: 'h1 { translate: 0 12px }' });
      const shifted = await landmarks(page);
      assert.throws(() => {
        assert.deepEqual(shifted, baseline);
      }, assert.AssertionError);
    }
  }
});

await test('plain lesson actions keep an eight pixel gap', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-actions-');
  await waitForLoad(page, `${origin}/en/guides/p2-git.html`);
  for (const selector of ['.lesson-goal li + li', '.step-actions > li + li']) {
    const spacing = await page.$eval(selector, (item) => {
      const previous = item.previousElementSibling;
      if (!previous) throw new Error('Missing list item');
      return item.getBoundingClientRect().top - previous.getBoundingClientRect().bottom;
    });
    assert.equal(spacing, 8, selector);
  }
});

await test('both lesson arrows stay together at large text sizes', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-arrows-');
  await page.setViewport({ width: 360, height: 800 });
  for (const locale of ['ru', 'en', 'he']) {
    await page.goto(`${origin}/${locale}/guides/p2-git.html`);
    await page.evaluate(async () => {
      document.documentElement.style.fontSize = '160%';
      await document.fonts.ready;
    });
    await waitForPaint(page);
    const positions = await page.$$eval('.course-route__edge', (arrows) =>
      arrows.map((arrow) => arrow.getBoundingClientRect().top),
    );
    assert.equal(positions.length, 2);
    assert.equal(positions[0], positions[1], locale);
  }
});

await test('lesson breadcrumbs space the arrow equally on both sides', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-crumbs-');
  for (const locale of ['ru', 'he']) {
    await waitForLoad(page, `${origin}/${locale}/guides/p2-git.html`);
    for (const width of [360, 1440]) {
      await page.setViewport({ width, height: 800 });
      await waitForPaint(page);
      const gaps = await page.$eval('.site-crumbs ol', (list) => {
        const link = list.querySelector('li + li');
        const current = list.querySelector('li[aria-current]');
        if (!link || !current) throw new Error('Missing lesson breadcrumb');
        const last =
          getComputedStyle(current).display === 'block'
            ? getComputedStyle(current, '::before').marginInlineEnd
            : getComputedStyle(current).columnGap;
        return [getComputedStyle(list).columnGap, getComputedStyle(link).columnGap, last];
      });
      assert.deepEqual(gaps, ['16px', '16px', '16px']);
    }
  }
});

await test('one divider separates neighbouring self-check rows', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-divider-');
  await waitForLoad(page, `${origin}/ru/guides/p2-git.html`);
  const borders = await page.$eval('.lesson-main .check li + li', (row) => {
    const previous = row.previousElementSibling;
    if (!previous) throw new Error('Missing previous row');
    return [
      getComputedStyle(previous).borderBottomWidth,
      getComputedStyle(row).borderTopWidth,
      getComputedStyle(row, '::after').borderTopWidth,
    ];
  });
  assert.deepEqual(borders, ['0px', '0px', '1px']);
});

await test('a fully clipped table header leaves visible cells subject to gap checks', async (t) => {
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const found = await sampleIssues(
    page,
    '<table style="border-spacing:0"><thead style="position:absolute;clip-path:inset(50%)">' +
      '<tr><th>Hidden left</th><th>Hidden right</th></tr></thead>' +
      '<tbody><tr><td style="padding:0">Visible left</td><td style="padding:0">Visible right</td></tr></tbody></table>',
  );
  assert.equal(found.length, 1, found.join('\n'));
  assert.match(found[0] ?? '', /Visible left.*Visible right.*0 px, min 8 px/u);
});

const switchPosition = (page: Page) =>
  page.$eval('.part-switch', (bar) => {
    const crumbs = document.querySelector('.site-crumbs');
    const title = document.querySelector('h1');
    if (!crumbs || !title) throw new Error('Missing page heading');
    const rect = bar.getBoundingClientRect();
    return {
      afterCrumbs: rect.top - crumbs.getBoundingClientRect().bottom,
      beforeHeading: rect.bottom <= title.getBoundingClientRect().top,
      height: rect.height,
    };
  });

await test('the stage switch follows breadcrumbs and precedes the title on both phone views', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'stage-switch-');
  await page.setViewport({ width: 360, height: 800 });
  for (const locale of ['ru', 'en', 'he']) {
    await page.goto(`${origin}/${locale}/guides/d1-delivery.html`);
    await page.evaluate(() => document.fonts.ready);
    const lesson = await switchPosition(page);
    assert.ok(lesson.beforeHeading);
    assert.ok(
      await page.$eval('.course-route__sign', (icon) => icon.getBoundingClientRect().width > 0),
    );
    await page.click('.part-switch a[href*="maturity"]');
    await page.waitForSelector('.stage-maturity');
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await switchPosition(page), lesson);
  }
});

function brokenWords(scope: Element): string[] {
  const split: string[] = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const words = (node.textContent ?? '').matchAll(/\p{L}+|\p{N}+(?:[., \u00a0\u202f]\p{N}+)*/gu);
    Array.from(words).forEach((match) => {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const boxes = Array.from(range.getClientRects());
      const lines = new Set(boxes.map((box) => Math.round(box.top)));
      if (lines.size > 1) split.push(match[0]);
    });
  }
  return split;
}

await test('the discrepancy table keeps words and numbers whole', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'table-words-');
  for (const locale of ['ru', 'en']) {
    await page.goto(`${origin}/${locale}/guides/s4b-legacy.html`);
    for (const [width, font] of [
      [768, '100%'],
      [1024, '100%'],
      [1440, '100%'],
      [1440, '160%'],
    ] as const) {
      await page.setViewport({ width, height: 800 });
      await page.evaluate(async (size) => {
        document.documentElement.style.fontSize = size;
        await document.fonts.ready;
      }, font);
      await waitForPaint(page);
      const split = await page.$eval('.step-discrepancy-table table', brokenWords);
      assert.deepEqual(split, [], `${locale} at ${width}px: ${split.join(', ')}`);
    }
  }
});

await test('a scrolling frame clips its contents only for neighbours outside it', async (t) => {
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const found = await sampleIssues(
    page,
    `
    <section style="width:160px;padding-block:12px">
      <div style="overflow-x:auto"><div style="display:flex;width:480px">
        <button style="width:240px">First</button><button>Second</button>
      </div></div>
    </section>`,
  );
  assert.equal(found.length, 1, found.join('\n'));
  assert.match(found[0] ?? '', /First.*Second.*0 px/u);
});

async function checkPhoneTable(page: Page, path: string): Promise<void> {
  if (path !== 'guides/p1-zachem.html') return;
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '160%';
  });
  await waitForPaint(page);
  const table = '.course-figure__table tbody';
  assert.deepEqual(await page.$eval(table, brokenWords), []);
}

await test('code and disclosure actions need a full block gap', async (t) => {
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const found = await sampleIssues(
    page,
    '<ol style="display:grid;gap:8px"><li><pre style="margin:0">Tree</pre></li>' +
      '<li><details><summary>More</summary></details></li></ol>',
  );
  assert.ok(
    found.some((issue) => /li:.*Tree.*li:.*More.*8 px, min 16 px/u.test(issue)),
    found.join('\n'),
  );
});
