import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import puppeteer, { type Page } from 'puppeteer-core';

import { buildLearningSite } from '../build/build-learning-pages.ts';
import { findChrome } from '../../lib/find-chrome.ts';

const LANGUAGES = ['ru', 'en', 'he'] as const;

/** Labels that leave their figure or cross the side of a box, measured in the page. */
const misplacedLabels = async (page: Page): Promise<string[]> =>
  page.$$eval('.course-figure svg', (figures) => {
    const TOLERANCE = 3;
    return figures.flatMap((figure) => {
      const frame = figure.getBoundingClientRect();
      const boxes = [...figure.querySelectorAll('rect')]
        .map((box) => box.getBoundingClientRect())
        .filter((box) => box.width > 40 && box.height > 24);
      return [...figure.querySelectorAll('text')]
        .filter((label) => {
          const area = label.getBoundingClientRect();
          if (area.width === 0) return false;
          const crosses = (edge: number): boolean =>
            area.left < edge - TOLERANCE && area.right > edge + TOLERANCE;
          const middle = (area.top + area.bottom) / 2;
          return (
            area.left < frame.left - TOLERANCE ||
            area.right > frame.right + TOLERANCE ||
            boxes.some(
              (box) =>
                middle > box.top &&
                middle < box.bottom &&
                (crosses(box.left) || crosses(box.right)),
            )
          );
        })
        .map((label) => label.textContent ?? '');
    });
  });

await test('figure labels stay inside their boxes in every language', async (t) => {
  const siteDir = await mkdtemp(join(tmpdir(), 'figure-labels-browser-'));
  t.after(() => rm(siteDir, { recursive: true, force: true }));
  await buildLearningSite(siteDir);
  const browser = await puppeteer.launch({
    executablePath: await findChrome(),
    headless: true,
    args: process.env.CI === 'true' ? ['--no-sandbox'] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  for (const language of LANGUAGES) {
    const guides = join(siteDir, language, 'guides');
    const files = (await readdir(guides)).filter((file) => file.endsWith('.html'));
    let measured = 0;
    const misplaced: string[] = [];
    for (const file of files) {
      await page.goto(pathToFileURL(join(guides, file)).href, { waitUntil: 'load' });
      measured += await page.$$eval('.course-figure svg text', (labels) => labels.length);
      misplaced.push(
        ...(await misplacedLabels(page)).map((label) => `${language}/guides/${file}: ${label}`),
      );
    }
    assert.deepEqual(misplaced, []);
    assert.ok(measured > 100, `${language}: the figures were measured`);
  }
});
