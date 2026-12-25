import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { builtLessons, openBuiltSitePage } from '../pages/browser-test-support.ts';

const MAX_SHIFT = 0.1;

const layoutShift = async (page: Page, url: string): Promise<number> => {
  await page.goto('about:blank');
  await page.goto(url, { waitUntil: 'load' });
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if ('value' in entry && typeof entry.value === 'number') total += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => {
          resolve(total);
        }, 400);
      }),
  );
};

await test('a lesson keeps its place while it loads and reads without scripts', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'lesson-first-paint-');
  const files = await builtLessons(join(output, 'ru/guides'));
  assert.equal(files.length, 19);

  for (const width of [1440, 1024, 390]) {
    await page.setViewport({ width, height: 900 });
    for (const file of files) {
      const shift = await layoutShift(page, `${origin}/ru/guides/${file}`);
      assert.ok(shift <= MAX_SHIFT, `${file} at ${width}px: CLS ${shift.toFixed(3)}`);
    }
  }

  await page.setJavaScriptEnabled(false);
  await page.setViewport({ width: 1440, height: 900 });
  for (const file of files) {
    await page.goto(`${origin}/ru/guides/${file}`, { waitUntil: 'load' });
    const seen = await page.evaluate(() => {
      const route = document.querySelector('.course-route');
      const heading = document.querySelector('h1');
      if (!route || !heading) throw new Error('the route strip or the heading is missing');
      return {
        steps: [...document.querySelectorAll<HTMLElement>('.step-list > li')].map(
          (step) => step.innerText.trim().length,
        ),
        checks: document.querySelectorAll('ul.check > li').length,
        strip: route.getBoundingClientRect().bottom,
        heading: heading.getBoundingClientRect().top,
      };
    });
    assert.ok(seen.steps.length > 0 && seen.steps.every((length) => length > 20), file);
    assert.ok(seen.checks > 0, `${file}: self-check`);
    assert.ok(seen.strip <= seen.heading, `${file}: the strip does not cover the heading`);
  }
});
