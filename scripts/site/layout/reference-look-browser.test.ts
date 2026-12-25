import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

/** A scrolling table is a `region` of the page, or a `group` where its section already has its name. */
type TableSelectors = Readonly<{
  path: string;
  wrap: string;
  scroller: string;
  hint: string;
  role: 'region' | 'group';
}>;

const LOCALES: readonly string[] = ['en', 'ru', 'he'];
const LOOK_PAGES: readonly string[] = [
  'roles.html',
  'glossary.html',
  'reading.html',
  'corporate-resources.html',
  'harness-levels.html',
  'intent-maturity-map.html',
  'architecture-maturity-map.html',
  'implementation-maturity-map.html',
  'testing-maturity-map.html',
  'release-maturity-map.html',
  'observation-maturity-map.html',
  'guides/p4-metarepository.html',
  'guides/examples/intent-plan/strong-intent.html',
];
const PHONE_HEADING_PAGES: readonly string[] = [
  'roles.html',
  'glossary.html',
  'reading.html',
  'corporate-resources.html',
  'harness-levels.html',
  'intent-maturity-map.html',
  'architecture-maturity-map.html',
  'guides/p4-metarepository.html',
  'guides/examples/intent-plan/strong-intent.html',
];
const ALLOWED_FONT_PX = new Set([13, 14, 16, 18, 22, 24, 30, 40, 56]);
const ALLOWED_RADIUS = new Set(['0px', '4px', '8px', '12px', '999px']);
const TABLE_PAGES: readonly TableSelectors[] = [
  {
    path: 'en/roles.html',
    wrap: '.reference-table-wrap',
    scroller: '.reference-table-scroll',
    hint: '.reference-table-hint',
    role: 'group',
  },
  {
    path: 'en/corporate-resources.html',
    wrap: '.reference-table-wrap',
    scroller: '.reference-table-scroll',
    hint: '.reference-table-hint',
    role: 'region',
  },
  {
    path: 'en/guides/p4-metarepository.html',
    wrap: '.meta-table-wrap',
    scroller: '.meta-table-scroll',
    hint: '.meta-table-hint',
    role: 'region',
  },
  {
    path: 'en/guides/examples/credit-calculator-intents/request-and-answers.html',
    wrap: '.meta-table-wrap',
    scroller: '.meta-table-scroll',
    hint: '.meta-table-hint',
    role: 'region',
  },
];
const FOOTER_PAGES: readonly string[] = [
  'roles.html',
  'glossary.html',
  'reading.html',
  'corporate-resources.html',
  'harness-levels.html',
  'guides/examples/intent-plan/strong-intent.html',
];
const PHONE_WIDTH = 360;
const PHONE_HEIGHT = 740;
const LARGE_TEXT = 160;
const PHONE_HEADING_PX = 24;
const SCALED_PHONE_HEADING_PX = 38.4;
const WIDE_WIDTHS: readonly number[] = [390, 1024, 1440];
const NARROW_WIDTHS: readonly number[] = [360, 760, 1024, 1440];

type View = Readonly<{
  page: Page;
  origin: string;
  path: string;
  width: number;
  height?: number;
}>;
type HeadingReading = Readonly<{
  size: number;
  overflow: number;
  split: readonly string[];
  left: number;
  right: number;
  viewport: number;
}>;
type LookReading = Readonly<{
  overflow: number;
  sizes: readonly string[];
  radii: readonly string[];
  shadows: readonly string[];
  background: string;
}>;
type TableReading = Readonly<{
  overflow: number;
  wrapWidth: number;
  hint: string;
  scroll: number;
  role: string | null;
  tabindex: string | null;
}>;

const openPage = async ({ page, origin, path, width, height = 900 }: View): Promise<void> => {
  await page.setViewport({ width, height });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(`${origin}/${path}`, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => {
        done(undefined);
      }),
    );
  });
};

const pageOpener =
  (page: Page, origin: string) =>
  (path: string, width: number, height = 900): Promise<void> =>
    openPage({ page, origin, path, width, height });

const readHeading = (page: Page): Promise<HeadingReading> =>
  page.evaluate(() => {
    const h1 = document.querySelector('h1');
    if (!h1) throw new Error('no h1');
    /** True when the characters from `start` sit on more than one painted line. */
    const crossesLines = (node: Text, start: number, length: number): boolean => {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + length);
      const tops = new Set(
        [...range.getClientRects()]
          .filter((rect) => rect.width > 0 && rect.height > 0)
          .map((rect) => Math.round(rect.top)),
      );
      return tops.size > 1;
    };
    /** The words of one text node that a line break cuts in two. */
    const splitWordsIn = (node: Text): string[] =>
      [...node.data.matchAll(/[^\s]+/gu)].flatMap((token) =>
        [...token[0].matchAll(/[\p{L}\p{N}]{2,}/gu)]
          .filter((word) => crossesLines(node, token.index + word.index, word[0].length))
          .map((word) => word[0]),
      );
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    const split: string[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node instanceof Text) split.push(...splitWordsIn(node));
    }
    const rect = h1.getBoundingClientRect();
    return {
      size: parseFloat(getComputedStyle(h1).fontSize),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      split,
      left: rect.left,
      right: rect.right,
      viewport: document.documentElement.clientWidth,
    };
  });

const readLook = (page: Page): Promise<LookReading> =>
  page.evaluate(() => {
    const root =
      document.querySelector('main') ??
      document.querySelector('.stage-maturity') ??
      document.querySelector('.page-shell') ??
      document.body;
    const elements = [root, ...root.querySelectorAll('*')].filter(
      (element) =>
        element instanceof Element &&
        !element.closest('nav[data-global-nav], .course-route, .site-crumbs'),
    );
    const styles = elements
      .map((element) => getComputedStyle(element))
      .filter((style) => style.display !== 'none' && style.visibility !== 'hidden');
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      sizes: [...new Set(styles.map((style) => style.fontSize))],
      radii: [
        ...new Set(
          styles.flatMap((style) => [
            style.borderTopLeftRadius,
            style.borderTopRightRadius,
            style.borderBottomLeftRadius,
            style.borderBottomRightRadius,
          ]),
        ),
      ],
      shadows: [
        ...new Set(styles.map((style) => style.boxShadow).filter((shadow) => shadow !== 'none')),
      ],
      background: getComputedStyle(document.documentElement).backgroundColor,
    };
  });

const readTable = (page: Page, selectors: TableSelectors): Promise<TableReading> =>
  page.evaluate(({ wrap: wrapSelector, scroller: scrollerSelector, hint: hintSelector }) => {
    const wrap = document.querySelector(wrapSelector);
    const scroller = document.querySelector(scrollerSelector);
    const hint = document.querySelector(hintSelector);
    if (!wrap || !scroller || !hint) throw new Error('table elements are missing');
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      wrapWidth: wrap.clientWidth,
      hint: getComputedStyle(hint).display,
      scroll: scroller.scrollWidth - scroller.clientWidth,
      role: scroller.getAttribute('role'),
      tabindex: scroller.getAttribute('tabindex'),
    };
  }, selectors);

const readFooter = (
  page: Page,
): Promise<Readonly<{ links: number; secondary: number; linkKind: number; primary: number }>> =>
  page.evaluate(() => {
    const nav = document.querySelector('.footer-nav');
    const primary = [...document.querySelectorAll('.btn--primary')].filter(
      (button) => button.checkVisibility() && !button.closest('nav[data-global-nav]'),
    ).length;
    return {
      links: nav ? nav.querySelectorAll('a').length : 0,
      secondary: nav ? nav.querySelectorAll('.btn--secondary').length : 0,
      linkKind: nav ? nav.querySelectorAll('.btn--link').length : 0,
      primary,
    };
  });

await test('phone headings are 24 px and keep their words whole in three languages', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  for (const locale of LOCALES)
    for (const path of PHONE_HEADING_PAGES) {
      await open(`${locale}/${path}`, PHONE_WIDTH, PHONE_HEIGHT);
      const plain = await readHeading(page);
      assert.equal(plain.size, PHONE_HEADING_PX, `${locale}/${path}: h1 on a 360 px phone`);
      await page.evaluate((scale) => {
        document.documentElement.style.fontSize = `${scale}%`;
      }, LARGE_TEXT);
      const scaled = await readHeading(page);
      assert.ok(
        Math.abs(scaled.size - SCALED_PHONE_HEADING_PX) < 0.2,
        `${locale}/${path}: 160% heading size`,
      );
      assert.ok(scaled.overflow <= 1, `${locale}/${path}: horizontal page scroll at 160%`);
      assert.deepEqual(scaled.split, [], `${locale}/${path}: split heading word at 160%`);
      assert.ok(
        scaled.left >= -0.5 && scaled.right <= scaled.viewport + 0.5,
        `${locale}/${path}: heading clipped`,
      );
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '';
      });
    }
});

/** One look reading against the type, radius, shadow and sheet scale. */
const assertLookScale = (path: string, width: number, look: LookReading): void => {
  assert.ok(look.overflow <= 1, `en/${path} at ${width}: horizontal page scroll`);
  assert.equal(look.background, 'rgb(255, 253, 248)', `en/${path}: sheet background`);
  for (const size of look.sizes)
    assert.ok(ALLOWED_FONT_PX.has(parseFloat(size)), `en/${path} at ${width}: font size ${size}`);
  for (const radius of look.radii)
    assert.ok(ALLOWED_RADIUS.has(radius), `en/${path} at ${width}: radius ${radius}`);
  assert.deepEqual(look.shadows, [], `en/${path} at ${width}: unexpected shadow`);
};

await test('the page look uses the type, radius, shadow and sheet scale', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  for (const width of WIDE_WIDTHS)
    for (const path of LOOK_PAGES) {
      await open(`en/${path}`, width);
      assertLookScale(path, width, await readLook(page));
    }
});

const MARGIN_PAGES = ['roles.html', 'glossary.html', 'reading.html', 'corporate-resources.html'];
const MARGIN_WIDTHS = [1024, 1280];
const MARGIN_HEADINGS =
  '.reference-panel > header h2, .reference-section__heading h2, .resource-section__header h2';

await test('a section heading in the margin does not cross into the text', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  const views = LOCALES.flatMap((locale) =>
    MARGIN_PAGES.flatMap((path) => MARGIN_WIDTHS.map((width) => ({ locale, path, width }))),
  );
  for (const { locale, path, width } of views) {
    await open(`${locale}/${path}`, width);
    const wide = await page.$$eval(MARGIN_HEADINGS, (headings) =>
      headings
        .filter((heading) => heading.scrollWidth > heading.clientWidth + 8)
        .map((heading) => heading.textContent),
    );
    assert.deepEqual(wide, [], `${locale}/${path} at ${width}`);
  }
});

await test('width thresholds change the look at 480, 760, 1024 and 1280 px', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  const headingAt = async (
    width: number,
  ): Promise<Readonly<{ h1: number; h2: number; column: string }>> => {
    await open('en/roles.html', width);
    return page.evaluate(() => {
      const h1 = document.querySelector('.reference-intro h1');
      const h2 = document.querySelector('.reference-panel h2');
      const panel = document.querySelector('.reference-panel');
      if (!h1 || !h2 || !panel) throw new Error('roles headings are missing');
      return {
        h1: parseFloat(getComputedStyle(h1).fontSize),
        h2: parseFloat(getComputedStyle(h2).fontSize),
        column: getComputedStyle(panel).gridTemplateColumns.split(' ')[0] ?? '',
      };
    });
  };
  assert.equal((await headingAt(479)).h1, 24);
  assert.equal((await headingAt(480)).h1, 30);
  assert.equal((await headingAt(759)).h2, 24);
  assert.equal((await headingAt(760)).h2, 30);
  assert.equal((await headingAt(1023)).h1, 30);
  assert.equal((await headingAt(1024)).h1, 40);
  assert.equal((await headingAt(1024)).column, '184px');
  assert.equal((await headingAt(1279)).column, '184px');
  assert.equal((await headingAt(1280)).column, '232px');
});

await test('tables scroll inside their frame and show the hint by container width', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  for (const width of NARROW_WIDTHS)
    for (const selectors of TABLE_PAGES) {
      await open(selectors.path, width);
      const table = await readTable(page, selectors);
      // On a phone a row is a card: only a narrow frame on a wider screen scrolls.
      const narrow = table.wrapWidth < 760 && width >= 760;
      assert.ok(table.overflow <= 1, `${selectors.path} at ${width}: horizontal page scroll`);
      assert.equal(table.role, selectors.role, `${selectors.path}: scroll region role`);
      assert.equal(table.tabindex, '0', `${selectors.path}: scroll region tab stop`);
      assert.equal(
        table.hint !== 'none',
        narrow,
        `${selectors.path} at ${width}: hint visibility by container width`,
      );
      assert.equal(
        table.scroll > 0,
        narrow,
        `${selectors.path} at ${width}: table scrolls inside its frame`,
      );
    }
});

await test('the next step is one secondary button or link and help pages have no filled button', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  for (const locale of LOCALES)
    for (const path of FOOTER_PAGES) {
      await open(`${locale}/${path}`, 1024);
      const footer = await readFooter(page);
      // An example has one way back, to its lesson; a reference page keeps the way to the course too.
      const back = Number(!path.startsWith('guides/examples/'));
      assert.equal(footer.links, 1 + back, `${locale}/${path}: footer links`);
      assert.equal(footer.secondary, 1, `${locale}/${path}: one secondary next step`);
      assert.equal(footer.linkKind, back, `${locale}/${path}: back link stays a link`);
      assert.equal(footer.primary, 0, `${locale}/${path}: no filled button on help`);
    }
  await open('en/implementation-maturity-map.html', 1024);
  const maturity = await page.evaluate(() => ({
    parts: document.querySelectorAll('.part-switch a').length,
    buttons: [...document.querySelectorAll('.stage-maturity .btn')].filter((button) =>
      button.checkVisibility(),
    ).length,
  }));
  assert.deepEqual(maturity, { parts: 2, buttons: 0 }, 'the switch is the only next step');
});

await test('example and metarepository pages keep a readable column, full-width title and quiet code blocks', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reference-look-');
  const open = pageOpener(page, origin);
  await open('en/guides/examples/intent-plan/strong-intent.html', 1440);
  const example = await page.evaluate(() => {
    const title = document.querySelector('.meta-content--example .meta-title h1');
    const paragraph = document.querySelector('.meta-content--example p');
    if (!title || !paragraph) throw new Error('example elements are missing');
    return {
      titleMaxWidth: getComputedStyle(title).maxWidth,
      paragraphMaxWidth: parseFloat(getComputedStyle(paragraph).maxWidth),
      paragraphWidth: paragraph.getBoundingClientRect().width,
    };
  });
  assert.equal(example.titleMaxWidth, 'none');
  assert.ok(example.paragraphMaxWidth <= 640, 'example prose measure');
  assert.ok(example.paragraphWidth <= 641, 'example prose width');

  await open('en/guides/p4-metarepository.html', 1440);
  const meta = await page.evaluate(() => {
    const copy = document.querySelector('.terminal-copy');
    const button = document.querySelector('.copy-example');
    const tools = document.querySelectorAll('.meta-tools .btn').length;
    const route = document.querySelectorAll('.meta-route .btn').length;
    const prose = document.querySelector('.meta-content p');
    if (!copy || !button || !prose) throw new Error('metarepository elements are missing');
    return {
      background: getComputedStyle(copy).backgroundColor,
      border: getComputedStyle(button).borderTopColor,
      tools,
      route,
      measure: parseFloat(getComputedStyle(prose).maxWidth),
    };
  });
  assert.equal(meta.background, 'rgb(244, 241, 232)', 'quiet code surface');
  assert.equal(meta.border, 'rgba(0, 0, 0, 0)', 'copy link-button has no visible frame');
  assert.equal(meta.tools, 2);
  assert.equal(meta.route, 3);
  assert.ok(meta.measure <= 640, 'metarepository prose measure');

  await open('en/harness-levels.html', 1024);
  const harness = await page.evaluate(() => {
    const image = document.querySelector('.harness-figure img');
    const scroller = document.querySelector('.harness-figure-scroll');
    const prose = document.querySelector('.harness-prose p');
    const compare = document.querySelector('.harness-compare');
    const panel = document.querySelector('.reference-panel > header');
    if (!image || !scroller || !prose || !compare || !panel)
      throw new Error('harness elements are missing');
    return {
      imageWidth: image.getBoundingClientRect().width,
      frameWidth: scroller.clientWidth,
      frameScrollHeight: scroller.scrollHeight,
      frameClientHeight: scroller.clientHeight,
      overflow: getComputedStyle(scroller).overflowX,
      measure: parseFloat(getComputedStyle(prose).maxWidth),
      columns: getComputedStyle(compare).gridTemplateColumns.split(' ').length,
      headerBorder: getComputedStyle(panel).borderTopWidth,
      headerBackground: getComputedStyle(panel).backgroundColor,
    };
  });
  assert.ok(harness.imageWidth > 600, 'the diagram is large enough to read');
  assert.ok(harness.imageWidth <= harness.frameWidth, 'the diagram is shown whole, not cut off');
  assert.ok(
    harness.frameScrollHeight <= harness.frameClientHeight,
    'nothing is hidden inside the frame: the diagram fits it',
  );
  assert.equal(harness.overflow, 'auto');
  assert.ok(harness.measure <= 640, 'harness prose measure');
  assert.equal(harness.columns, 2);
  assert.equal(harness.headerBorder, '0px');
  assert.equal(harness.headerBackground, 'rgba(0, 0, 0, 0)');

  await open('en/roles.html', 390);
  const team = await page.evaluate(() => {
    const grid = document.querySelector('.reference-team-grid');
    if (!grid) throw new Error('roles team grid is missing');
    return getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  });
  assert.equal(team, 1, 'roles team blocks stack on a phone');
});
