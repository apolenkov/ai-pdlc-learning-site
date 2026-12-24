import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';

import type { HTTPRequest, Page } from 'puppeteer-core';

import { openBuiltSitePage, waitForPaint } from '../pages/browser-test-support.ts';

/** The map, an example, a lesson and a reference page. */
const PAGES = [
  'index.html',
  'examples/credit-calculator.html',
  'guides/p1-zachem.html',
  'glossary.html',
];
/** The phone reads with a default font of 160 %. */
const VIEWS = [
  { name: 'computer', width: 1440, height: 900, font: 16 },
  { name: 'phone', width: 360, height: 740, font: 26 },
];
const HEADER = '.site-topbar .language-switch, .site-topbar';
const GOOD_SHIFT = 0.1;
const PAUSE_MS = 700;

const boxesOf = (page: Page, parts: string): Promise<number[][]> =>
  page.$$eval(parts, (found) =>
    found.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    }),
  );

/** Sum of the layout shifts since the navigation, no smaller than the CLS of the load. */
const shiftSum = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      new Promise<number>((done) => {
        let sum = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) sum += Number(Reflect.get(entry, 'value'));
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => {
          done(sum);
        }, 300);
      }),
  );

interface Visit {
  first: Page;
  origin: string;
  view: (typeof VIEWS)[number];
}

/** A page of its own for one view; a request that `hold` takes waits for the test to let it go. */
const openView = async (
  { first, origin, view }: Visit,
  hold: (request: HTTPRequest) => boolean,
): Promise<Page> => {
  const page = await first.browser().newPage();
  const session = await page.createCDPSession();
  await session.send('Page.enable');
  await session.send('Page.setFontSizes', { fontSizes: { standard: view.font } });
  // A page behind another one gets no animation frames.
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.setViewport({ width: view.width, height: view.height });
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    if (!request.url().startsWith(origin)) void request.abort().catch(() => undefined);
    else if (!hold(request)) void request.continue().catch(() => undefined);
  });
  return page;
};

interface LateScript {
  path: string;
  /** The file that arrives late. */
  file: string;
  /** The elements that must keep their place. */
  parts: string;
}

/** A script arrives late, as on a slow line: the page is already drawn. */
const lateScript = async (visit: Visit, { path, file, parts }: LateScript): Promise<void> => {
  const { origin, view } = visit;
  const held = Promise.withResolvers<HTTPRequest>();
  const page = await openView(visit, (request) => {
    const late = new URL(request.url()).pathname.endsWith(file);
    if (late) held.resolve(request);
    return late;
  });
  const loaded = page.goto(`${origin}/ru/${path}`, { waitUntil: 'networkidle0' });
  const script = await held.promise;
  await page.waitForSelector('.site-topbar .language-switch');
  // No frame is promised while a script is pending: a pause lets the browser draw.
  await new Promise((done) => setTimeout(done, PAUSE_MS));
  const before = await boxesOf(page, parts);
  assert.ok(before.length > 0, parts);
  await script.continue();
  await loaded;
  await waitForPaint(page);
  assert.deepEqual(
    await boxesOf(page, parts),
    before,
    `${view.name} ${path}: ${parts} keeps its place`,
  );
  await page.close();
};

/** The filter field and the crumb line stand before their scripts arrive. */
const lateGlossary = async (visit: Visit): Promise<void> => {
  for (const [file, parts] of [
    ['/glossary-filter.js', '.reference-group-index'],
    ['/course-motion.js', '.reference-intro'],
  ] as const)
    await lateScript(visit, { path: 'glossary.html', file, parts });
};

await test('the search moves nothing in the header and the pages load without a jump', async (t) => {
  const { output, origin, page: first } = await openBuiltSitePage(t, 'site-search-layout-');
  for (const view of VIEWS)
    for (const path of PAGES) {
      const visit = { first, origin, view };
      await lateScript(visit, { path, file: '/search.js', parts: HEADER });
      const page = await openView(visit, () => false);
      await page.goto(`${origin}/ru/${path}`, { waitUntil: 'networkidle0' });
      await waitForPaint(page);
      const sum = await shiftSum(page);
      assert.ok(sum < GOOD_SHIFT, `${view.name} ${path}: layout shift ${sum}`);
      await page.close();
    }

  for (const view of VIEWS) await lateGlossary({ first, origin, view });

  // A button label of a page is not a word of its text: it ran into the next heading.
  const fragments = join(output, 'pagefind/fragment');
  const glued =
    /[\p{L}\d](?:Что подготовить|What to prepare|\u05DE\u05D4 \u05DC\u05D4\u05DB\u05D9\u05DF)/u;
  for (const name of await readdir(fragments)) {
    const text = gunzipSync(await readFile(join(fragments, name))).toString('utf8');
    assert.doesNotMatch(text, glued, name);
  }
});
