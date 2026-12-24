import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { lessonIdOf } from '../../guides/lesson-page.ts';
import { openBuiltSitePage } from '../pages/browser-test-support.ts';
import { applyTextScale, installPhoneText, setPhoneWidth } from './phone/phone-text-probe.ts';

const MAX_OFFSET = 2;
const LARGE_TEXT = 160;
const VIEWS = [
  { width: 1440, percent: 100 },
  { width: 360, percent: 100 },
  { width: 360, percent: LARGE_TEXT },
] as const;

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

/** The marks that stand outside the start padding of their items: the right side in Hebrew. */
const strayMarks = (page: Page): Promise<number> =>
  page.$$eval(
    '.check__toggle',
    (toggles) =>
      toggles.filter((toggle) => {
        const item = toggle.closest('li') ?? toggle;
        const style = getComputedStyle(item);
        const outer = item.getBoundingClientRect();
        const box = toggle.getBoundingClientRect();
        const gap = style.direction === 'rtl' ? outer.right - box.right : box.left - outer.left;
        return gap < -0.5 || gap + box.width > parseFloat(style.paddingInlineStart) + 0.5;
      }).length,
  );

/** A page with a self-check that is written by hand and is not built from the lesson data. */
const HAND_WRITTEN = 'p4-metarepository.html';

const lessonFiles = (guides: string): string[] =>
  readdirSync(guides).filter(
    (file) =>
      file === HAND_WRITTEN ||
      (file.endsWith('.html') && lessonIdOf(readFileSync(join(guides, file), 'utf8')) !== null),
  );

await test('every self-check mark stands on the first line of its item', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'check-marks-');
  await installPhoneText(page);
  const lessons = lessonFiles(join(output, 'en/guides'));
  assert.ok(lessons.length > 0, 'lessons');
  const visits = (['en', 'ru', 'he'] as const).flatMap((locale) =>
    VIEWS.flatMap((view) => lessons.map((file) => ({ locale, file, ...view }))),
  );

  for (const { locale, width, percent, file } of visits) {
    await setPhoneWidth(page, width);
    await page.goto(`${origin}/${locale}/guides/${file}`, { waitUntil: 'load' });
    if (percent !== 100) await applyTextScale(page, 'adjust', percent);
    const label = `${locale}/${file} at ${width}px, text ${percent}%`;
    const offsets = await markOffsets(page);
    assert.ok(offsets.length > 0, `${label}: self-check`);
    const worst = Math.max(...offsets);
    assert.ok(worst <= MAX_OFFSET, `${label}: a mark is ${worst.toFixed(1)}px off its line`);
    assert.equal(await strayMarks(page), 0, `${label}: marks away from the start of their items`);
  }
});
