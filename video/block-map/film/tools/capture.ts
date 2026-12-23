#!/usr/bin/env node
// Photographs the course pages for the scenes: node tools/capture.ts <built site>, for example dist/site.
// Output: assets/page/<shot>.png and assets/film/1-shots.js with the frames that the camera and the rings use.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Page } from 'puppeteer-core';

import {
  launchTestBrowser,
  startSiteServer,
} from '../../../../scripts/lib/browser-test-support.ts';

const film = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** A laptop-sized page keeps the text large in the film; two device pixels keep it sharp. */
const VIEWPORT = { width: 1280, height: 720, deviceScaleFactor: 2 };
const STILL = '*, *::before, *::after { animation: none !important; transition: none !important; }';

interface Shot {
  readonly page: string;
  /** The shot spans the page from the top of the first element to the bottom of the last one. */
  readonly from: string;
  readonly to: string;
  /** Page pixels kept below the last element. */
  readonly below?: number;
  readonly frames: Readonly<Record<string, string>>;
}

/** The lesson goes first: the course page then offers to continue from it. */
const SHOTS: Readonly<Record<string, Shot>> = {
  lesson: {
    page: 's1-git.html',
    from: '.site-topbar',
    to: '.course-route',
    frames: {
      analysis: '.site-topbar [data-nav-item="analysis"]',
      first: '.course-route a.course-route__dot',
      current: '.is-current > .course-route__dot',
      next: '.is-current + .course-route__step > .course-route__dot',
      status: '.course-route__status',
    },
  },
  footer: {
    page: 's1-git.html',
    from: '.footer-nav',
    to: '.footer-nav',
    below: 20,
    frames: { back: '.footer-nav a[href="index.html"]' },
  },
  hero: {
    page: 'index.html',
    from: '.head',
    to: '.head',
    frames: { proceed: '.head .continue' },
  },
  map: {
    page: 'index.html',
    from: '#course-map',
    to: '#course-map',
    frames: {
      why: '[id="map-П1"]',
      markdown: '[id="map-П2"]',
      sdd: '[id="map-П3"]',
      sddGain: '[id="map-П3"] .course-map__gain',
      sddBefore: '[id="map-П3"] .course-map__before',
      sddAudience: '[id="map-П3"] .course-map__audience',
      sddFilm: '[id="map-П3"] .course-map__films',
      stepOne: '[id="map-С1"]',
      stepFive: '[id="map-С5"]',
      branchNote: '.course-map__branch-note',
      stepSixA: '[id="map-С4а"]',
      stepSixABefore: '[id="map-С4а"] .course-map__before',
      stepSixB: '[id="map-С4б"]',
      stepSeven: '[id="map-Д1"]',
    },
  },
};

interface Frame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Positions of the shot on the page and of its frames inside the shot, in CSS pixels. */
const measure = (
  page: Page,
  shot: Shot,
): Promise<{ top: number; height: number; frames: Record<string, Frame> }> =>
  page.evaluate(({ from, to, below = 0, frames }) => {
    const find = (selector: string): Element => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`The page has no ${selector}`);
      return element;
    };
    const top = Math.floor(find(from).getBoundingClientRect().top + scrollY);
    /** The frame ends where the text ends: rows of the map keep their gap as padding. */
    const frame = (selector: string): Frame => {
      const element = find(selector);
      const { x, y, width, height } = element.getBoundingClientRect();
      if (!width || !height) throw new Error(`${selector} is not visible`);
      const style = getComputedStyle(element);
      const above = parseFloat(style.paddingTop);
      const h = height - above - parseFloat(style.paddingBottom);
      return { x, y: y + scrollY - top + above, w: width, h };
    };
    return {
      top,
      height: Math.ceil(find(to).getBoundingClientRect().bottom + scrollY) - top + below,
      frames: Object.fromEntries(Object.entries(frames).map(([name, s]) => [name, frame(s)])),
    };
  }, shot);

const wholePixels = (_key: string, value: unknown): unknown =>
  typeof value === 'number' ? Math.round(value) : value;

const site = process.argv[2];
if (!site) throw new Error('Usage: node tools/capture.ts <built site>');
const { server, origin } = await startSiteServer(resolve(site));
const browser = await launchTestBrowser();
try {
  const page = await browser.newPage();
  await page.setViewport(VIEWPORT);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await mkdir(join(film, 'assets/page'), { recursive: true });
  const shots: Record<string, object> = {};
  for (const [name, shot] of Object.entries(SHOTS)) {
    await page.goto(`${origin}/en/guides/${shot.page}`, { waitUntil: 'networkidle0' });
    await page.addStyleTag({ content: STILL });
    await page.evaluate(() => document.fonts.ready);
    const { top, height, frames } = await measure(page, shot);
    await page.screenshot({
      path: join(film, `assets/page/${name}.png`),
      clip: { x: 0, y: top, width: VIEWPORT.width, height },
      captureBeyondViewport: true,
    });
    shots[name] = { size: { w: VIEWPORT.width, h: height }, frames };
  }
  await mkdir(join(film, 'assets/film'), { recursive: true });
  await writeFile(
    join(film, 'assets/film/1-shots.js'),
    `/* Written by tools/capture.ts together with the pictures in assets/page. */\nwindow.PAGE_SHOTS = ${JSON.stringify(shots, wholePixels, 2)};\n`,
  );
} finally {
  await browser.close();
  server.close();
}
