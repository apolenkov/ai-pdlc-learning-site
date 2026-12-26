import assert from 'node:assert/strict';
import test from 'node:test';

import { openBuiltSitePage, waitForPaint } from '../pages/browser-test-support.ts';

await test('the active contents link clears the sticky heading after scrolling back', async (t) => {
  const { page, origin } = await openBuiltSitePage(t, 'toc-current-');
  await page.setViewport({ width: 360, height: 600 });
  for (const locale of ['ru', 'he']) {
    for (const size of [160, 100]) {
      await page.goto(`${origin}/${locale}/guides/p2-git.html`);
      await page.evaluate(async (font) => {
        document.documentElement.style.fontSize = String(font) + '%';
        await document.fonts.ready;
        document.getElementById('step-toc')?.showPopover();
      }, size);
      await waitForPaint(page);
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight * 0.95, behavior: 'instant' });
      });
      await waitForPaint(page);
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight * 0.45, behavior: 'instant' });
      });
      await waitForPaint(page);
      const state = await page.$eval('#step-toc', (toc) => {
        const rect = (selector: string) => toc.querySelector(selector)?.getBoundingClientRect();
        const row = rect('a[aria-current]');
        const title = rect('h2');
        const close = rect('.step-toc__close');
        if (!row || !title || !close) throw new Error('Incomplete contents');
        return {
          top: row.top,
          header: Math.max(title.bottom, close.bottom),
          bottom: row.bottom,
          end: toc.getBoundingClientRect().bottom,
        };
      });
      assert.ok(
        state.top >= state.header && state.bottom <= state.end,
        `${locale} ${size}% ${JSON.stringify(state)}`,
      );
    }
  }
});
