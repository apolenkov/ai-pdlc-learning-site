import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBuiltSitePage } from '../../site/pages/browser-test-support.ts';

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
  // The films are off the pages, so the line names no minutes of video.
  assert.match(lead, /^\d+ שלבים והכנה: \D+\.$/u);
  assert.doesNotMatch(lead, /[a-z]{2}/iu);

  await page.goto(`${origin}/he/guides/index.html`, { waitUntil: 'load' });
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs += 1;
    void dialog.dismiss().catch(() => undefined);
  });
  await page.waitForFunction(
    () => document.querySelector<HTMLElement>('#pp-actions')?.hidden === false,
    { timeout: 5000 },
  );
  assert.equal(
    await page.$eval('#progress-panel', (panel) => panel.getAttribute('aria-label')),
    'ההתקדמות שלכם',
  );
  await page.click('#pp-steps');
  await page.click('#pp-clear');
  await page.waitForFunction(
    () => document.querySelector<HTMLElement>('#pp-confirm')?.hidden === false,
    { timeout: 5000 },
  );
  assert.equal(
    await page.$eval('#pp-confirm', (button) => button.textContent.trim()),
    'למחוק את כל ההתקדמות',
  );
  await page.click('#pp-confirm');
  await page.waitForFunction(
    () => document.querySelector('#pp-message')?.textContent.includes('ההתקדמות נמחקה'),
    { timeout: 5000 },
  );
  assert.equal(dialogs, 0, 'the confirmation stands in the panel, not in a browser dialog');
  assert.match(
    await page.$eval('#pp-steps', (node) => node.textContent),
    /^הושלמו 0 מתוך 6 שלבים$/u,
  );
});
