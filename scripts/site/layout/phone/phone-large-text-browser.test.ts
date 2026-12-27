import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import {
  launchTestBrowser,
  openBuiltSitePage,
  restrictPageToOrigin,
} from '../../pages/browser-test-support.ts';
import { addFilmControls } from './phone-film-controls.ts';
import {
  applyTextScale,
  installPhoneText,
  phoneProblems,
  type ScaleMode,
  setHyphens,
  setPhoneWidth,
} from './phone-text-probe.ts';

/** One page of every type: the map, the course list, lessons, maturity maps, reference, examples, the deck. */
const PAGES = [
  'index.html',
  'guides/index.html',
  'guides/intent.html',
  'guides/p1-zachem.html',
  'guides/s2-review.html',
  'guides/s4-product.html',
  'guides/d1-delivery.html',
  'intent-maturity-map.html',
  'analysis-maturity-map.html',
  'architecture-maturity-map.html',
  'guides/preparation.html',
  'roles.html',
  'glossary.html',
  'reading.html',
  'corporate-resources.html',
  'guides/examples/credit-calculator-intents/request-and-answers.html',
  'guides/examples/legacy-calculator/confluence-page.html',
  'analytics-process-sdd.html',
];
const LOCALES = ['en', 'ru', 'he'];
/** The part of a 740 px phone screen left under the browser bars. */
const FIRST_SCREEN = 640;

type Scales = readonly (readonly [ScaleMode, number])[];
const NARROW: Scales = [
  ['adjust', 100],
  ['adjust', 130],
  ['adjust', 160],
  ['adjust', 200],
  ['root', 160],
  ['root', 200],
  ['frozen', 160],
];
const WIDE: Scales = [
  ['adjust', 130],
  ['adjust', 160],
];

interface Sweep {
  readonly page: Page;
  readonly view: string;
  readonly widths: readonly number[];
  readonly scales: Scales;
}

/** Problems of the view at one width and one scale, labelled with both. */
const problemsAtScale = async (
  sweep: Sweep,
  width: number,
  [mode, percent]: readonly [ScaleMode, number],
): Promise<string[]> => {
  await applyTextScale(sweep.page, mode, percent);
  const problems = await phoneProblems(sweep.page, mode);
  return problems.map((problem) => `${sweep.view} ${width}px ${mode} ${percent}%: ${problem}`);
};

const problemsAt = async (sweep: Sweep): Promise<readonly string[]> => {
  const { page, widths, scales } = sweep;
  const found: string[] = [];
  for (const width of widths) {
    await setPhoneWidth(page, width);
    for (const scale of scales) found.push(...(await problemsAtScale(sweep, width, scale)));
    await applyTextScale(page, 'adjust', 100);
  }
  return found;
};

const problemsOf = async (page: Page, url: string): Promise<readonly string[]> => {
  await setPhoneWidth(page, 320);
  await page.goto(url, { waitUntil: 'load' });
  const withDictionary = await problemsAt({
    page,
    view: 'hyphens',
    widths: [320, 360],
    scales: [['adjust', 160]],
  });
  await setHyphens(page, 'manual');
  return [
    ...withDictionary,
    ...(await problemsAt({ page, view: 'no hyphens', widths: [320, 360], scales: NARROW })),
    ...(await problemsAt({ page, view: 'no hyphens', widths: [390, 412], scales: WIDE })),
  ];
};

await test('enlarged phone text never overlaps, leaves the screen or splits a word', async (t) => {
  const { output, origin, page: first } = await openBuiltSitePage(t, 'phone-large-text-');
  await addFilmControls(output, LOCALES);
  const problems = await Promise.all(
    LOCALES.map(async (locale) => {
      // A context opens its own window: a tab behind another one can wait a second for every frame.
      const context = await first.browser().createBrowserContext();
      const page = await context.newPage();
      await restrictPageToOrigin(page, origin);
      await installPhoneText(page);
      const found: string[] = [];
      await page.goto(`${origin}/${locale}/index.html`, { waitUntil: 'load' });
      await page.waitForSelector('select[data-pilot-audio]');
      for (const path of PAGES)
        for (const problem of await problemsOf(page, `${origin}/${locale}/${path}`))
          found.push(`${locale}/${path} ${problem}`);
      return found;
    }),
  );
  assert.deepEqual(problems.flat(), []);
});

await test('a lesson with every fold open fits a phone with large text', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'phone-opened-answers-');
  await installPhoneText(page);
  await setPhoneWidth(page, 360);
  for (const locale of LOCALES) {
    for (const lesson of ['s2-review', 's4-product', 'p2-git']) {
      await page.goto(`${origin}/${locale}/guides/${lesson}.html`, { waitUntil: 'load' });
      await applyTextScale(page, 'adjust', 160);
      await page.$$eval('main details', (folds) => {
        for (const fold of folds) fold.setAttribute('open', '');
      });
      assert.deepEqual(await phoneProblems(page, 'adjust'), [], `${locale}/${lesson}`);
    }
  }
});

await test('the texts of a lesson row never cover each other on a computer', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'computer-map-');
  await installPhoneText(page);
  await page.setViewport({ width: 1280, height: 800 });
  for (const locale of LOCALES) {
    await page.goto(`${origin}/${locale}/guides/index.html`, { waitUntil: 'load' });
    const overlaps = (await phoneProblems(page, 'adjust')).filter((text) =>
      text.includes('overlap'),
    );
    assert.deepEqual(overlaps, [], locale);
  }
});

const PAGES_WITH_MAIN_BUTTON = ['index.html', 'guides/index.html', 'guides/intent.html'];

/** A reader who has passed the first step of the course on the page: the button names the next lesson. Layout shifts are
 * summed from the first paint. */
const followReturningReader = (page: Page): Promise<unknown> =>
  page.evaluateOnNewDocument(
    (key, checks) => {
      const stage = location.pathname.endsWith('/intent.html') ? 'i1' : '1';
      const place = { stage, at: 1, section: { anchor: 'step-02', number: 2 } };
      const marks = { [stage]: checks[stage] ?? [] };
      localStorage.setItem(key, JSON.stringify({ version: 1, marks, place }));
      new PerformanceObserver((list) => {
        const shift = list
          .getEntries()
          .reduce((sum, entry) => sum + Number(Reflect.get(entry, 'value')), 0);
        const { dataset } = document.documentElement;
        dataset.shift = String(Number(dataset.shift ?? 0) + shift);
      }).observe({ type: 'layout-shift', buffered: true });
    },
    PROGRESS_KEY,
    LESSON_CHECKS,
  );

await test('the main button stays on the first phone screen and moves nothing when it appears', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'phone-main-button-');
  await installPhoneText(page);
  await followReturningReader(page);
  for (const locale of LOCALES)
    for (const path of PAGES_WITH_MAIN_BUTTON) {
      const view = `${locale}/${path}`;
      await setPhoneWidth(page, 320);
      await page.goto(`${origin}/${view}`, { waitUntil: 'networkidle0' });
      const shift = await page.evaluate(() => Number(document.documentElement.dataset.shift ?? 0));
      assert.ok(shift < 0.02, `${view}: the page moved by ${shift}`);
      const name = await page.$eval('[data-continue]', (link) => link.getAttribute('aria-label'));
      assert.ok(name, `${view}: the button does not name the lesson`);
      await setPhoneWidth(page, 360);
      await applyTextScale(page, 'adjust', 160);
      const bottom = await page.$eval(
        '[data-continue]',
        (button) => button.getBoundingClientRect().bottom,
      );
      assert.ok(bottom <= FIRST_SCREEN, `${view}: the main button ends at ${bottom}px`);
    }
});

/** The probe itself: every kind of broken text has an example that must be reported. */
const BROKEN: Readonly<Record<string, readonly [html: string, report: RegExp, mode?: ScaleMode]>> =
  {
    'a scroller cut by its parent': [
      '<div style="height:20px;overflow:hidden"><div style="overflow:auto;height:100px"><p>First<br>Second</p></div></div>',
      /cut by .*Second/u,
    ],
    'lines of a paragraph over each other with frozen line boxes': [
      '<p style="font-size:32px;line-height:16px">First<br>Second</p>',
      /overlap: First × Second/u,
      'frozen',
    ],
    'a thin link under a line of text': [
      '<div>Title<br><a href="/next" style="font-size:12px">Go</a></div>',
      /small target .*Go/u,
    ],
    'a heading of a section under the menu after a jump': [
      '<nav style="position:fixed;top:0;left:0;right:0;height:60px;background:#fff"><a href="#part" style="display:block;height:40px">Part</a></nav><div style="height:1500px"></div><section id="part"><div style="height:900px"><h2 style="margin:0">Part</h2></div></section><div style="height:1500px"></div>',
      /hidden after a jump: #part/u,
    ],
    'a line cut from below': [
      '<p style="height:20px;overflow:hidden;width:120px">Two lines of a longer text</p>',
      /cut by .*Two lines/u,
    ],
    'a cut cell inside a scroller': [
      '<div style="overflow-x:auto"><div style="width:60px;overflow:hidden;white-space:nowrap">Requirements</div></div>',
      /cut by .*Requirements/u,
    ],
    'lines of one paragraph over each other': [
      '<p style="font-size:32px;line-height:16px;width:200px">Lines of one paragraph</p>',
      /overlap: Lines of one/u,
    ],
    'labels of a drawing over each other': [
      '<svg width="200" height="60"><text x="10" y="30">First label</text><text x="30" y="34">Second label</text></svg>',
      /overlap: First label × Second label/u,
    ],
    'a thin link outside a sentence': [
      '<p><a href="#a" style="font-size:12px">Alone</a></p>',
      /small target .*Alone/u,
    ],
    'words with a slash split in a narrow column': [
      '<p style="width:60px;overflow-wrap:anywhere">development/maintenance</p>',
      /split word: development/u,
    ],
    'a heading under the menu after a jump': [
      '<nav style="position:fixed;top:0;left:0;right:0;height:60px;background:#fff"><a href="#stage" style="display:block;height:40px">Stage</a></nav><div style="height:1500px"></div><h2 id="stage">Stage</h2><div style="height:1500px"></div>',
      /hidden after a jump: #stage/u,
    ],
    'a floating button over the text': [
      '<p>Covered words</p><button style="position:fixed;left:0;top:10px;height:40px;width:200px">Back</button>',
      /covered: .*Covered words|covered: .*Back/u,
    ],
    'a page wider than the screen': ['<p style="width:500px">Wide</p>', /page is \d+px too wide/u],
  };

await test('the probe reports every kind of broken text', async (t) => {
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await installPhoneText(page);
  await setPhoneWidth(page, 360);
  for (const [name, [html, report, mode = 'adjust']] of Object.entries(BROKEN)) {
    await page.goto(
      `data:text/html,${encodeURIComponent(`<!doctype html><meta name="viewport" content="width=device-width"><body>${html}`)}`,
    );
    assert.match((await phoneProblems(page, mode)).join('\n'), report, name);
  }
});

await test('the home heading keeps words intact on a phone without a dictionary', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'phone-heading-');
  const views = LOCALES.flatMap((locale) => [320, 344, 360].map((width) => ({ locale, width })));
  for (const { locale, width } of views) {
    await setPhoneWidth(page, width);
    await page.goto(`${origin}/${locale}/index.html`, { waitUntil: 'load' });
    await setHyphens(page, 'manual');
    for (const size of [16, 26, 32]) {
      const result = await page.$eval(
        '.poster h1',
        async (heading, pixels) => {
          document.documentElement.style.fontSize = `${pixels}px`;
          await document.fonts.ready;
          const node = heading.firstChild;
          if (!(node instanceof Text)) throw new Error('Missing heading text');
          const range = document.createRange();
          const broken = [];
          for (const match of node.data.matchAll(/\p{L}+/gu)) {
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
            if (range.getClientRects().length > 1) broken.push(match[0]);
          }
          if (heading.scrollWidth > heading.clientWidth) broken.push('overflow');
          return { lang: heading.closest('[lang]')?.getAttribute('lang'), broken };
        },
        size,
      );
      assert.deepEqual(result, { lang: locale, broken: [] }, `${locale} ${width}px at ${size}px`);
    }
  }
});
