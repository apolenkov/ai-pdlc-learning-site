import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { FIGURE_LANGUAGES, openFigurePages } from './figure-pages-test-support.ts';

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
  const { page, filesOf, open } = await openFigurePages(t, 'figure-labels-browser-');

  for (const language of FIGURE_LANGUAGES) {
    const files = await filesOf(language);
    let measured = 0;
    const misplaced: string[] = [];
    for (const file of files) {
      await open(language, file);
      measured += await page.$$eval('.course-figure svg text', (labels) => labels.length);
      misplaced.push(
        ...(await misplacedLabels(page)).map((label) => `${language}/guides/${file}: ${label}`),
      );
    }
    assert.deepEqual(misplaced, []);
    assert.ok(measured > 100, `${language}: the figures were measured`);
  }
});
