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
const GOOD_SHIFT = 0.1;
const PAUSE_MS = 700;

const headerBoxes = (page: Page): Promise<number[][]> =>
  page.$$eval('.site-topbar .language-switch, header.site-topbar', (found) =>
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

/** The script of the search arrives late, as on a slow line: the header is already drawn. */
const lateSearch = async (visit: Visit, path: string) => {
  const { origin, view } = visit;
  const held = Promise.withResolvers<HTTPRequest>();
  const page = await openView(visit, (request) => {
    const late = new URL(request.url()).pathname.endsWith('/search.js');
    if (late) held.resolve(request);
    return late;
  });
  const loaded = page.goto(`${origin}/ru/${path}`, { waitUntil: 'networkidle0' });
  const script = await held.promise;
  await page.waitForSelector('.site-topbar .language-switch');
  // No frame is promised while a script is pending: a pause lets the browser draw.
  await new Promise((done) => setTimeout(done, PAUSE_MS));
  const before = await headerBoxes(page);
  await script.continue();
  await loaded;
  await waitForPaint(page);
  assert.deepEqual(
    await headerBoxes(page),
    before,
    `${view.name} ${path}: the header keeps its place`,
  );
  await page.close();
};

await test('the search moves nothing in the header and the pages load without a jump', async (t) => {
  const { output, origin, page: first } = await openBuiltSitePage(t, 'site-search-layout-');
  for (const view of VIEWS)
    for (const path of PAGES) {
      const visit = { first, origin, view };
      await lateSearch(visit, path);
      const page = await openView(visit, () => false);
      await page.goto(`${origin}/ru/${path}`, { waitUntil: 'networkidle0' });
      await waitForPaint(page);
      const sum = await shiftSum(page);
      assert.ok(sum < GOOD_SHIFT, `${view.name} ${path}: layout shift ${sum}`);
      await page.close();
    }

  // A button label of a page is not a word of its text: it ran into the next heading.
  const fragments = join(output, 'pagefind/fragment');
  const glued =
    /[\p{L}\d](?:Что подготовить|What to prepare|\u05DE\u05D4 \u05DC\u05D4\u05DB\u05D9\u05DF)/u;
  for (const name of await readdir(fragments)) {
    const text = gunzipSync(await readFile(join(fragments, name))).toString('utf8');
    assert.doesNotMatch(text, glued, name);
  }
});
