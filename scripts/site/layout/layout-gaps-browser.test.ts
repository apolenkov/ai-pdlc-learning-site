// Neighbouring elements must not glue: the gap check of standards/layout-gaps.ts runs over the built
// site pages of both locales at 360, 768, 1440 and 360 with the font at 160 %. The page set mirrors
// what a person opens first: the home map, the course route, a guide, a stage, a lesson, a maturity map.
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  checkLayoutGaps,
  type GapException,
  type GapPage,
} from '../../../standards/layout-gaps.ts';
import { openBuiltSitePage, waitForPaint } from '../pages/browser-test-support.ts';

/** Main pages in the owner's words: home and PDLC map, route, guide, stage, lesson, maturity map. */
const PAGES = [
  ['index.html', 'home and PDLC map'],
  ['guides/index.html', 'the course route'],
  ['guides/preparation.html', 'the preparation guide'],
  ['guides/intent.html', 'one stage'],
  ['guides/i1-effect.html', 'one lesson'],
  ['intent-maturity-map.html', 'one maturity map'],
] as const;

/**
 * Exceptions the owner agreed to: controls whose parts touch on purpose. Keyed by page path.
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
  'guides/i1-effect.html': [
    {
      selector: '.course-route > *, .part-switch > *',
      reason:
        'The sticky route strip and the switch are header controls: title, edges and the content button fill the fixed 48 px bar and touch on purpose.',
    },
    {
      selector: '.site-crumbs li, .site-crumbs li a',
      reason:
        'The crumb line «Все этапы / stage / step» is one navigation strip, its separators are punctuation between neighbours.',
    },
    {
      selector: '.check li',
      reason:
        'The self-check list is a table of rows: each row carries its own padding and a divider line, so the boxes of neighbouring rows touch by design.',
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

await test('neighbouring elements keep a gap on every main page', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'gaps-');
  const found: string[] = [];
  for (const locale of ['ru', 'en']) {
    for (const [path, what] of PAGES) {
      await waitForLoad(page, `${origin}/${locale}/${path}`);
      const issues = await checkLayoutGaps(gapDriver(page), EXCEPTIONS[path] ?? []);
      found.push(...issues.map((one) => `${locale}/${path} (${what}): ${one}`));
    }
  }
  assert.deepEqual(found, [], `${found.length} glued pair(s):\n${found.join('\n')}`);
});
