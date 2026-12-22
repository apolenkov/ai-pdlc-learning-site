import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../../lib/browser-test-support.ts';
import {
  applyTextScale,
  installPhoneText,
  phoneProblems,
  setHyphens,
  setPhoneWidth,
  type ScaleMode,
} from './phone-text-probe.ts';

/** One page of every type: the map, the course list, lessons, maturity maps, reference, examples, the deck. */
const PAGES = [
  'index.html',
  'guides/index.html',
  'guides/p1-zachem.html',
  'guides/s2-review.html',
  'guides/s4-product.html',
  'guides/d1-delivery.html',
  'intent-maturity-map.html',
  'architecture-maturity-map.html',
  'roles.html',
  'glossary.html',
  'corporate-resources.html',
  'guides/examples/credit-calculator-intents/request-and-answers.html',
  'guides/examples/legacy-calculator/confluence-page.html',
  'analytics-process-sdd.html',
];
const LOCALES = ['en', 'ru', 'he'];
const WIDTHS = [320, 360, 390, 412];
const SCALES: readonly (readonly [ScaleMode, number])[] = [
  ['adjust', 100],
  ['adjust', 130],
  ['adjust', 160],
  ['adjust', 200],
  ['root', 130],
  ['root', 160],
  ['root', 200],
  ['frozen', 130],
  ['frozen', 160],
];

const problemsAt = async (
  page: Page,
  where: string,
  scales: typeof SCALES,
): Promise<readonly string[]> => {
  const found: string[] = [];
  for (const width of WIDTHS) {
    await setPhoneWidth(page, width);
    for (const [mode, percent] of scales) {
      await applyTextScale(page, mode, percent);
      for (const problem of await phoneProblems(page, mode))
        found.push(`${where} ${width}px ${mode} ${percent}%: ${problem}`);
    }
    await applyTextScale(page, 'adjust', 100);
  }
  return found;
};

await test('enlarged phone text never overlaps, leaves the screen or splits a word', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'phone-large-text-');
  await installPhoneText(page);
  for (const locale of LOCALES)
    for (const path of PAGES)
      await t.test(`${locale}/${path}`, async () => {
        await setPhoneWidth(page, WIDTHS[0]!);
        await page.goto(`${origin}/${locale}/${path}`, { waitUntil: 'load' });
        const withDictionary = await problemsAt(page, 'auto', [['adjust', 160]]);
        await setHyphens(page, 'manual');
        const withoutDictionary = await problemsAt(page, 'manual', SCALES);
        assert.deepEqual([...withDictionary, ...withoutDictionary], []);
      });
});
