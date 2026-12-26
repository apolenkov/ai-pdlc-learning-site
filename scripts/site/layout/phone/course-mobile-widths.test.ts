import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import test, { type TestContext } from 'node:test';

import type { Browser, Page } from 'puppeteer-core';

import { SUPPORTED_LOCALES } from '../../../i18n/bilingual/bilingual-locales.ts';
import {
  addGuideVideos,
  GUIDE_VIDEO_DIR,
  GUIDE_VIDEOS,
  readVideoManifest,
} from '../../../video/player/guide-video/guide-video.ts';
import { buildLearningSite } from '../../build/build-learning-pages.ts';
import {
  closeSiteServer,
  launchTestBrowser,
  startSiteServer,
} from '../../pages/browser-test-support.ts';
import { assertLessonLayout } from './course-mobile-listings.ts';

const siteLocaleCodes = SUPPORTED_LOCALES.map(({ code }) => code);
const sourceRoute = (file: string): string =>
  file.replace(new RegExp(`^(?:${siteLocaleCodes.join('|')})/`, 'u'), '');

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Control {
  label: string;
  box: Box;
}

// `page.evaluate` sends this one function to the browser: every helper it needs lives inside it.
const navigationProblems = (): string[] => {
  /** The global navigation of the page, with a clear error when the page has none. */
  const navElement = (): HTMLElement => {
    const nav = document.querySelector<HTMLElement>('[data-global-nav]');
    if (!nav) throw new Error('the page has no global navigation');
    return nav;
  };
  /** Scroll strips clip offscreen controls: the painted portion of the element's box. */
  const clippedToPaint = (el: Element): Box => {
    const rect = el.getBoundingClientRect();
    let box: Box = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const clip = parent.getBoundingClientRect();
      if (/(auto|scroll|hidden|clip)/u.test(style.overflowX) || style.contain.includes('paint')) {
        box = {
          ...box,
          left: Math.max(box.left, clip.left),
          right: Math.min(box.right, clip.right),
        };
      }
      if (/(auto|scroll|hidden|clip)/u.test(style.overflowY) || style.contain.includes('paint')) {
        box = {
          ...box,
          top: Math.max(box.top, clip.top),
          bottom: Math.min(box.bottom, clip.bottom),
        };
      }
    }
    return box;
  };
  /** A counter whose painted part is smaller than its box shows only a piece of the count. */
  const clippedCounter = (el: Element, rect: DOMRect, box: Box): boolean =>
    el.matches('.counter') &&
    (box.left > rect.left + 1 ||
      box.right < rect.right - 1 ||
      box.top > rect.top + 1 ||
      box.bottom < rect.bottom - 1 ||
      el.scrollWidth > el.clientWidth + 1);
  const outsideViewport = (box: Box): boolean => box.left < -1 || box.right > innerWidth + 1;
  const overlaps = (a: Box, b: Box): boolean =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  /** Controls beyond the viewport edge, and pairs of controls standing on each other. */
  const geometryErrors = (controls: readonly Control[]): string[] =>
    controls.flatMap(({ label, box }, index) => [
      ...(outsideViewport(box) ? [`outside viewport: ${label}`] : []),
      ...controls
        .slice(index + 1)
        .filter((other) => overlaps(box, other.box))
        .map((other) => `overlap: ${label} / ${other.label}`),
    ]);

  const errors: string[] = [];
  if (document.documentElement.scrollWidth > innerWidth + 1)
    errors.push('page horizontal overflow');
  const nav = navElement();
  if (nav.scrollWidth > nav.clientWidth + 1) errors.push('navigation horizontal overflow');
  for (const counter of nav.querySelectorAll<HTMLElement>('.counter'))
    if (!counter.checkVisibility()) errors.push('counter is hidden');
  const controls = [...nav.querySelectorAll<HTMLElement>('a, button, summary, .counter')]
    .filter((el) => el.checkVisibility())
    .map((el) => {
      const rect = el.getBoundingClientRect();
      const box = clippedToPaint(el);
      if (clippedCounter(el, rect, box))
        errors.push(`counter is clipped: ${el.textContent.trim()}`);
      return { label: el.textContent.trim(), box };
    })
    .filter(({ box }) => box.right > box.left && box.bottom > box.top);
  return [...errors, ...geometryErrors(controls)];
};

const trackResourceFailures = (page: Page): string[] => {
  const failures: string[] = [];
  page.on('response', (response) => {
    if (['stylesheet', 'script'].includes(response.request().resourceType()) && !response.ok())
      failures.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => {
    if (['stylesheet', 'script'].includes(request.resourceType())) failures.push(request.url());
  });
  return failures;
};

const assertNoviceLinkOpensPreparation = async (page: Page): Promise<void> => {
  await page.click('.level-choice details:first-child > summary');
  await page.click('.level-choice a[href="#course-prereq"]');
  const selector = 'section.card--prep:target > .prep-panel[open] > summary';
  const heading = await page.waitForSelector(selector, { visible: true });
  assert.ok(heading && (await heading.isIntersectingViewport()));
  // The second click keeps the same hash, yet it must open a card the reader has closed.
  await page.click(selector);
  await page.click('.level-choice a[href="#course-prereq"]');
  assert.ok(await page.waitForSelector(selector, { visible: true }));
};

const assertExpandedMenu = async (page: Page, file: string, width: number): Promise<void> => {
  assert.equal(
    await page.$$eval(
      '.site-page-actions a, .site-page-actions button, .site-page-actions summary, .site-page-actions .counter',
      (controls) =>
        controls.every((el) => {
          const box = el.getBoundingClientRect();
          const nav = el.closest('nav');
          if (!nav) throw new Error('a page control stands outside the navigation');
          const navBox = nav.getBoundingClientRect();
          return (
            !el.checkVisibility() ||
            (box.left >= navBox.left &&
              box.right <= navBox.right &&
              box.top >= navBox.top &&
              box.bottom <= navBox.bottom)
          );
        }),
    ),
    true,
    `${file} at ${width}: expanded menu exposes every page control`,
  );
  await page.focus('[data-global-nav] [data-nav-item="reference"]');
  await page.keyboard.press('Escape');
  assert.deepEqual(
    await page.$eval('.site-nav-more', (el) => {
      const navigation = el.closest('nav');
      if (!navigation) throw new Error('the More button stands outside the navigation');
      return {
        expanded: el.getAttribute('aria-expanded'),
        navigation: navigation.getAttribute('data-expanded'),
        focused: document.activeElement === el,
      };
    }),
    { expanded: 'false', navigation: 'false', focused: true },
    `${file} at ${width}: Escape closes More and restores focus`,
  );
};

type VideoSpec = (typeof GUIDE_VIDEOS)[number];
type SiteLocale = (typeof SUPPORTED_LOCALES)[number];
type VideoManifest = Awaited<ReturnType<typeof readVideoManifest>>;

/** The film a locale of the lesson plays, and the audio locale the lesson asks for. */
const filmOf = (
  manifest: VideoManifest,
  locale: SiteLocale,
): { file: string; audioLocale: string | undefined } => {
  const audioLocale = 'videoLocale' in locale ? locale.videoLocale : undefined;
  const file =
    audioLocale === 'en' ? (manifest.localized?.en?.video?.file ?? manifest.file) : manifest.file;
  return { file, audioLocale };
};

/** One lesson: the availability of its film per locale and a check that every promised film is local. */
const videoAvailability = async (
  t: TestContext,
  localFilms: ReadonlySet<string>,
  spec: VideoSpec,
): Promise<Map<string, boolean>> => {
  const manifest = await readVideoManifest(undefined, spec);
  const plays = SUPPORTED_LOCALES.map((locale) => {
    const { file, audioLocale } = filmOf(manifest, locale);
    return { key: `${locale.code}/${spec.page}`, file, wanted: Boolean(audioLocale) };
  });
  const filmPages = new Map<string, boolean>();
  for (const play of plays) filmPages.set(play.key, play.wanted && localFilms.has(play.file));
  const expectedFilms = new Set(plays.filter((play) => play.wanted).map((play) => play.file));
  for (const file of expectedFilms)
    await t.test(`${spec.page}: #lesson-video (${file})`, async () => {
      // A missing film is an error, not a skip: scripts/gates/test-run-reporter.ts lists no skips,
      // so a silent one would only reject the whole run later. Fetch the films first: video:fetch.
      assert.ok(
        localFilms.has(file),
        `${file} is not in ${GUIDE_VIDEO_DIR}: run npm run video:fetch before npm test`,
      );
      assert.ok((await stat(resolve(GUIDE_VIDEO_DIR, file))).size > 0, file);
    });
  return filmPages;
};

const lessonFilmAvailability = async (t: TestContext): Promise<Map<string, boolean>> => {
  const localFilms = new Set(await readdir(GUIDE_VIDEO_DIR));
  const filmPages = new Map<string, boolean>();
  for (const spec of GUIDE_VIDEOS.filter((video) => !video.extra))
    for (const [key, available] of await videoAvailability(t, localFilms, spec))
      filmPages.set(key, available);
  return filmPages;
};

const assertMobileFrame = async (page: Page, file: string, width: number): Promise<void> => {
  if (width > 480) return;
  const frame = await page.$eval('.site-topbar', (nav) => {
    const main = document.querySelector('main');
    const content =
      [...(main?.children ?? [])].find(
        (child) =>
          child.getClientRects().length > 0 && getComputedStyle(child).visibility !== 'hidden',
      ) ?? main;
    return {
      bottom: nav.getBoundingClientRect().bottom,
      contentTop: content?.getBoundingClientRect().top,
      deck: nav.classList.contains('deck-topbar'),
    };
  });
  const limit = frame.deck ? 64 : 124;
  assert.ok(
    frame.bottom <= limit,
    `${file} at ${width}: resting header ends at ${frame.bottom}px, limit ${limit}px`,
  );
  if (!frame.deck) {
    if (frame.contentTop === undefined)
      throw new Error(`${file} at ${width}: page has visible main content`);
    assert.ok(
      frame.contentTop >= frame.bottom,
      `${file} at ${width}: content starts at ${frame.contentTop}px under the ${frame.bottom}px header`,
    );
  }
};

interface BuildScan {
  readonly output: string;
  readonly origin: string;
  readonly browser: Browser;
  readonly filmPages: ReadonlyMap<string, boolean>;
  readonly geometryFailures: string[];
}

interface PageScan extends BuildScan {
  readonly page: Page;
  readonly file: string;
  readonly route: string;
  readonly failures: readonly string[];
}

/** Deck lesson: the navigation must stay whole after Next and after returning Home. */
const assertDeckNavigation = async (scan: PageScan, width: number): Promise<void> => {
  const { page, file, geometryFailures } = scan;
  await page.click('#next');
  await page.waitForFunction(() =>
    document.querySelector('#counter')?.textContent.startsWith('02 /'),
  );
  geometryFailures.push(
    ...(await page.evaluate(navigationProblems)).map(
      (problem) => `${file} at ${width}, after Next: ${problem}`,
    ),
  );
  await page.keyboard.press('Home');
  await page.waitForFunction(() =>
    document.querySelector('#counter')?.textContent.startsWith('01 /'),
  );
  geometryFailures.push(
    ...(await page.evaluate(navigationProblems)).map(
      (problem) => `${file} at ${width}, after returning to the first slide: ${problem}`,
    ),
  );
};

/** Where the top bar stands: the deck is fixed, wide screens sticky, phones relative. */
const topbarPosition = (route: string, width: number): string => {
  if (route === 'analytics-process-sdd.html') return 'fixed';
  return width >= 1024 ? 'sticky' : 'relative';
};

/** Opens More and waits for the menu; false when the page shows no visible More button. */
const openMore = async (scan: PageScan, width: number): Promise<boolean> => {
  const more = await scan.page.$('.site-nav-more');
  if (!more || !(await more.isVisible())) return false;
  await more.click();
  await scan.page
    .waitForFunction(
      () => document.querySelector('[data-global-nav]')?.getAttribute('data-expanded') === 'true',
      { timeout: 1000 },
    )
    .catch(() => scan.geometryFailures.push(`${scan.file} at ${width}: More did not open`));
  return true;
};

/** One More-menu state: how the menu is set, and the label written into every recorded problem. */
interface MoreState {
  readonly label: string;
  readonly expanded: boolean;
}

/** Navigation geometry in one More state; the open state is skipped when the page has no More button. */
const checkMoreState = async (scan: PageScan, width: number, state: MoreState): Promise<void> => {
  if (state.expanded && !(await openMore(scan, width))) return;
  const problems = await scan.page.evaluate(navigationProblems);
  assert.deepEqual(
    problems.filter((problem) => problem.startsWith('counter')),
    [],
    `${scan.file} at ${width}, ${state.label}: entire counter must remain visible`,
  );
  scan.geometryFailures.push(
    ...problems.map((problem) => `${scan.file} at ${width}, ${state.label}: ${problem}`),
  );
  if (!state.expanded && scan.route === 'analytics-process-sdd.html')
    await assertDeckNavigation(scan, width);
  if (state.expanded) await assertExpandedMenu(scan.page, scan.file, width);
};

const MORE_STATES: readonly MoreState[] = [
  { label: 'expanded=false', expanded: false },
  { label: 'expanded=true', expanded: true },
];

/** One page at one width: layout, top bar position, phone frame and both More states. */
const checkWidth = async (scan: PageScan, width: number): Promise<void> => {
  const { page, file, route, failures } = scan;
  await page.setViewport({ width, height: 1000 });
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => {
          done(undefined);
        }),
      ),
  );
  await assertLessonLayout(page, file, route, width, scan.filmPages.get(file) === true);
  assert.deepEqual(failures, [], `${file}: CSS/JS must load`);
  assert.equal(
    await page.$eval('.site-topbar', (el) => getComputedStyle(el).position),
    topbarPosition(route, width),
    `${file} at ${width}px`,
  );
  await assertMobileFrame(page, file, width);
  for (const state of MORE_STATES) await checkMoreState(scan, width, state);
};

/** One built page opened once and checked at all supported widths; 1 when the page was checked. */
const checkPage = async (scan: BuildScan, file: string): Promise<number> => {
  const route = sourceRoute(file);
  const html = await readFile(resolve(scan.output, file), 'utf8');
  if (!scan.filmPages.has(file) && !html.includes('data-global-nav')) return 0;
  const page = await scan.browser.newPage();
  const failures = trackResourceFailures(page);
  await page.goto(`${scan.origin}/ai-pdlc-learning-site/${file}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const opened: PageScan = { ...scan, page, file, route, failures };
  for (const width of [320, 390, 768, 1024, 1440]) await checkWidth(opened, width);
  if (route === 'guides/p2-git.html') await assertNoviceLinkOpensPreparation(page);
  assert.deepEqual(failures, [], `${file}: CSS/JS must load`);
  await page.close();
  return 1;
};

/** Adds the film player to every locale build that plays a localized film. */
const addLocaleFilms = async (output: string): Promise<void> => {
  for (const locale of SUPPORTED_LOCALES)
    if ('videoLocale' in locale)
      await addGuideVideos(
        resolve(output, locale.code),
        true,
        undefined,
        locale.videoLocale,
        output,
      );
};

await test('built course: navigation geometry and expanded More at all supported widths', async (t) => {
  await mkdir('.cache', { recursive: true });
  const output = await mkdtemp(resolve('.cache/mobile-geometry-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildLearningSite(output);
  const filmPages = await lessonFilmAvailability(t);
  await addLocaleFilms(output);

  // CI runs Chromium inside the runner container as root. Find/launch before opening the server.
  const browser = await launchTestBrowser();
  const { server, origin } = await startSiteServer(output, '/ai-pdlc-learning-site');
  try {
    const files = (await readdir(output, { recursive: true })).filter((name) =>
      name.endsWith('.html'),
    );
    for (const file of filmPages.keys())
      assert.ok(files.includes(file), `missing lesson page: ${file}`);
    const scan: BuildScan = { output, origin, browser, filmPages, geometryFailures: [] };
    let checked = 0;
    for (const file of files) checked += await checkPage(scan, file);
    assert.deepEqual(scan.geometryFailures, []);
    assert.ok(checked > 0, 'built pages with shared navigation must be checked');
    console.log(`Checked ${checked} built pages at five widths, including visible More menus`);
  } finally {
    await browser.close();
    await closeSiteServer(server);
  }
});
