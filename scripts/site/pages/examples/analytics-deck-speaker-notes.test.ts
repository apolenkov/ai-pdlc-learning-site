import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import { buildLearningSite } from '../../build/build-learning-pages.ts';
import { closeSiteServer, launchTestBrowser, startSiteServer } from '../browser-test-support.ts';

await test('speaker notes stay English while navigating all seven deck slides', async (t) => {
  const cache = resolve('.cache');
  await mkdir(cache, { recursive: true });
  const output = await mkdtemp(resolve(cache, 'analytics-deck-speaker-notes-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildLearningSite(output);

  const browser = await launchTestBrowser();
  const { server, origin } = await startSiteServer(output, '/ai-pdlc-learning-site');

  try {
    const page = await browser.newPage();
    await page.goto(`${origin}/ai-pdlc-learning-site/en/analytics-process-sdd.html`, {
      waitUntil: 'load',
    });
    await page.click('#speaker-toggle');
    await page.waitForSelector('#speaker-panel.is-open');

    for (let slide = 1; slide <= 7; slide += 1) {
      await page.waitForFunction(
        (expectedSlide) => {
          const counter = document.querySelector('#counter')?.textContent?.trim();
          return counter === `${String(expectedSlide).padStart(2, '0')} / 07`;
        },
        {},
        slide,
      );
      const notes = await page.$eval('#speaker-panel', (panel) => ({
        title: panel.querySelector('#speaker-title')?.textContent?.trim() ?? '',
        context: panel.querySelector('#speaker-context')?.textContent?.trim() ?? '',
        labels: [...panel.querySelectorAll('.speaker-section h3')].map(
          (label) => label.textContent?.trim() ?? '',
        ),
        fields: [...panel.querySelectorAll('.speaker-section p')].map(
          (field) => field.textContent?.trim() ?? '',
        ),
      }));
      assert.match(notes.title, /^Talk:/u, `slide ${slide} title`);
      assert.doesNotMatch(
        JSON.stringify(notes),
        /[А-Яа-яЁё]/u,
        `slide ${slide} speaker notes should be fully translated: ${JSON.stringify(notes)}`,
      );
      assert.ok(notes.context, `slide ${slide} context is present`);
      assert.equal(notes.labels.length, 4, `slide ${slide} has all speaker-note sections`);
      assert.ok(notes.fields.every(Boolean), `slide ${slide} has all speaker-note fields`);
      if (slide < 7)
        await page.$eval('button#next', (button) => {
          button.click();
        });
    }
    await page.close();
  } finally {
    await browser.close();
    await closeSiteServer(server);
  }
});
