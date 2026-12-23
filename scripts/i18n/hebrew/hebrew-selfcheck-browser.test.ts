import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBuiltSitePage } from '../../lib/browser-test-support.ts';

await test('the self-check, the last card and the reset question speak Hebrew in the browser', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'hebrew-selfcheck-');
  await page.goto(`${origin}/he/guides/o1-observation.html`, { waitUntil: 'load' });
  const total = await page.$$eval('button.check__toggle', (toggles) => {
    for (const toggle of toggles) toggle.click();
    return toggles.length;
  });
  assert.ok(total > 0, 'the last lesson has a self-check');
  await page.waitForFunction(
    () => document.querySelector('.check__toast')?.textContent?.includes('הנקודה במסלול סומנה'),
    { timeout: 5000 },
  );
  const lead = await page.$eval('.route-finale__lead', (node) => node.textContent ?? '');
  assert.match(lead, /^\d+ שלבים והכנה: כ־\d+ דקות/u);
  assert.doesNotMatch(lead, /[a-z]{2}/iu);

  await page.goto(`${origin}/he/guides/index.html`, { waitUntil: 'load' });
  const questions: string[] = [];
  page.once('dialog', (dialog) => {
    questions.push(dialog.message());
    dialog.accept().catch(assert.ifError);
  });
  await page.waitForFunction(
    () => document.querySelector<HTMLElement>('[data-route-reset]')?.hidden === false,
    { timeout: 5000 },
  );
  // The click waits for the answer to the dialog, so it runs after this call returns.
  await page.$eval('button[data-route-reset]', (button) => {
    setTimeout(() => {
      button.click();
    });
  });
  await page.waitForFunction(
    () => document.querySelector<HTMLElement>('[data-route-reset]')?.hidden,
    { timeout: 5000 },
  );
  assert.deepEqual(questions, ['לאפס את כל ההתקדמות בבדיקה העצמית בדפדפן הזה?']);
});
