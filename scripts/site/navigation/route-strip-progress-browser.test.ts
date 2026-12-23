import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import { openBuiltSitePage } from '../../lib/browser-test-support.ts';

const saveProgress = (page: Page, marks: Readonly<Record<string, readonly string[]>>) =>
  page.evaluate(
    (key, value) => {
      localStorage.setItem(key, value);
    },
    PROGRESS_KEY,
    JSON.stringify({ version: 1, marks }),
  );

const stripState = (page: Page) =>
  page.evaluate(() => ({
    completed: document.querySelector('.course-route__completed')?.textContent,
    passed: [...document.querySelectorAll('.course-route__step.is-passed')].map((step) =>
      step.getAttribute('data-route-id'),
    ),
    hasContents: document.querySelector('.course-route__toc') !== null,
  }));

await test('the strip of an open lesson follows the progress saved in another tab', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'strip-progress-');
  await page.goto(`${origin}/ru/guides/s1-git.html`, { waitUntil: 'load' });
  const preparation = ['0', '0a', 'sdd', 'metarepo'];
  assert.deepEqual(await stripState(page), {
    completed: '1 из 4 пройдено',
    passed: preparation,
    hasContents: true,
  });

  const otherTab = await page.browserContext().newPage();
  await otherTab.goto(`${origin}/ru/guides/index.html`, { waitUntil: 'load' });
  await saveProgress(otherTab, { '2': LESSON_CHECKS['2'] ?? [] });

  await page.waitForSelector('.course-route__step.is-passed[data-route-id="2"]');
  assert.deepEqual(await stripState(page), {
    completed: '1 из 4 пройдено',
    passed: [...preparation, '2'],
    hasContents: true,
  });
});
