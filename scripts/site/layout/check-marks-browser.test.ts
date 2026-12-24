import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const MAX_OFFSET = 2;
/** The first pages of the stages have the marker of a lesson, but no self-check. */
const STAGE_PAGES = ['index.html', 'preparation.html', 'intent.html'];

/** The marks of the self-check against the first line of the text of their items, in pixels. */
const markOffsets = (page: Page): Promise<number[]> =>
  page.$$eval('.check__toggle', (toggles) =>
    toggles.map((toggle) => {
      const item = toggle.closest('li') ?? toggle;
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
      let text = walker.nextNode();
      while (text instanceof Text && text.data.trim() === '') text = walker.nextNode();
      const range = document.createRange();
      range.selectNodeContents(text ?? item);
      const line = range.getBoundingClientRect();
      const first = range.getClientRects()[0] ?? line;
      const box = toggle.getBoundingClientRect();
      return Math.abs(box.top + box.height / 2 - (first.top + first.height / 2));
    }),
  );

const isLesson = (path: string): boolean =>
  /<body\b[^>]*\sdata-stage="/u.test(readFileSync(path, 'utf8'));

const lessonFiles = (guides: string): string[] =>
  readdirSync(guides).filter(
    (file) => file.endsWith('.html') && !STAGE_PAGES.includes(file) && isLesson(join(guides, file)),
  );

await test('every self-check mark stands on the first line of its item', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'check-marks-');
  const lessons = lessonFiles(join(output, 'en/guides'));
  assert.ok(lessons.length > 0, 'lessons');
  const visits = (['en', 'ru', 'he'] as const).flatMap((locale) =>
    [1440, 360].flatMap((width) => lessons.map((file) => ({ locale, width, file }))),
  );

  for (const { locale, width, file } of visits) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${origin}/${locale}/guides/${file}`, { waitUntil: 'load' });
    const label = `${locale}/${file} at ${width}px`;
    const offsets = await markOffsets(page);
    assert.ok(offsets.length > 0, `${label}: self-check`);
    const worst = Math.max(...offsets);
    assert.ok(worst <= MAX_OFFSET, `${label}: a mark is ${worst.toFixed(1)}px off its line`);
  }
});
