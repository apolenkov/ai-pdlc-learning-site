import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import { openBuiltSitePage } from '../../lib/browser-test-support.ts';

const clearStorage = async (page: Page, origin: string): Promise<void> => {
  await page.goto(`${origin}/en/guides/index.html`, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.clear();
  });
};

await test('the intent course saves self-check marks on steps i1 and i4 and keeps them after reload', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-progress-');
  for (const [path, stage] of [
    ['/en/guides/i1-effect.html', 'i1'],
    ['/en/guides/i4-accept.html', 'i4'],
  ] as const) {
    await clearStorage(page, origin);
    await page.goto(origin + path, { waitUntil: 'load' });
    const checks = LESSON_CHECKS[stage] ?? [];
    assert.ok(checks.length > 0, stage);
    await page.$$eval('button.check__toggle', (buttons) => {
      for (const button of buttons) button.click();
    });
    const stored = await page.evaluate(
      (key, lesson) => {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (!value || typeof value !== 'object' || !('marks' in value)) return null;
        const marks = value.marks;
        if (!marks || typeof marks !== 'object') return null;
        const selected: unknown = Reflect.get(marks, lesson);
        if (!Array.isArray(selected)) return null;
        return selected.filter((item): item is string => typeof item === 'string');
      },
      PROGRESS_KEY,
      stage,
    );
    assert.deepEqual([...(stored ?? [])].sort(), [...checks].sort(), stage);
    await page.reload({ waitUntil: 'load' });
    const checked = await page.$$eval('button.check__toggle', (buttons) =>
      buttons.map((button) => button.getAttribute('aria-checked')),
    );
    assert.deepEqual(
      checked,
      checks.map(() => 'true'),
      stage,
    );
  }
});

await test('a click inside a check item link, summary or a text selection changes no mark', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-progress-click-');
  await clearStorage(page, origin);
  await page.goto(`${origin}/en/guides/p3-sdd.html`, { waitUntil: 'load' });
  const firstToggle = 'li[data-check] button.check__toggle';
  const checked = () => page.$eval(firstToggle, (button) => button.getAttribute('aria-checked'));

  await page.evaluate(() => {
    const link = document.querySelector('li[data-check] a');
    link?.addEventListener('click', (event) => {
      event.preventDefault();
    });
  });
  await page.click('li[data-check] a');
  assert.equal(await checked(), 'false', 'a nested link does not toggle the item');

  await page.evaluate(() => {
    const item = document.querySelector('li[data-check]');
    item?.insertAdjacentHTML(
      'beforeend',
      '<details><summary>Answer</summary><p>Body</p></details>',
    );
  });
  await page.click('li[data-check] summary');
  assert.equal(await checked(), 'false', 'a summary does not toggle the item');

  const drag = await page.evaluate(() => {
    const item = document.querySelector('li[data-check]');
    const text = [...(item?.childNodes ?? [])].find((node) => node.nodeType === Node.TEXT_NODE);
    if (!text) throw new Error('no check text');
    const range = document.createRange();
    range.selectNodeContents(text);
    const rect = range.getBoundingClientRect();
    return {
      x: rect.left + 2,
      x2: Math.min(rect.right - 2, rect.left + 160),
      y: rect.top + rect.height / 2,
    };
  });
  await page.mouse.move(drag.x, drag.y);
  await page.mouse.down();
  await page.mouse.move(drag.x2, drag.y);
  await page.mouse.up();
  const selected = await page.evaluate(() => window.getSelection()?.toString().trim() ?? '');
  assert.ok(selected.length > 0, 'text is selected');
  assert.equal(await checked(), 'false', 'a text selection does not toggle the item');

  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await page.mouse.click(drag.x2 - 4, drag.y);
  assert.equal(await checked(), 'true', 'the free item text toggles the mark');
  await page.click(firstToggle);
  assert.equal(await checked(), 'false', 'the toggle button toggles the mark back');
});

await test('double and triple click on a check item word keep the mark unchanged', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-progress-multi-');
  await clearStorage(page, origin);
  await page.goto(`${origin}/en/guides/p3-sdd.html`, { waitUntil: 'load' });
  const item = 'li[data-check]';
  const checked = () =>
    page.$eval(`${item} button.check__toggle`, (button) => button.getAttribute('aria-checked'));
  assert.equal(await checked(), 'false');
  await page.click(item, { count: 2 });
  assert.equal(await checked(), 'false', 'double click keeps the mark');
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await page.click(item, { count: 3 });
  assert.equal(await checked(), 'false', 'triple click keeps the mark');
});
