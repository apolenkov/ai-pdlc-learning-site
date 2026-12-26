// A closed menu takes no space while keeping its links in the browser's text search.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../../pages/browser-test-support.ts';

const MENU = 'details.language-switch';
const GROUP = `${MENU} [role="group"]`;
const fragment = (url: string, text: string) => `${url}#:~:text=${encodeURIComponent(text)}`;
const height = (page: Page) => page.$eval(GROUP, (el) => el.getBoundingClientRect().height);

const assertSearchable = async (page: Page, selector: string) => {
  const style = await page.$eval(selector, (el) => {
    const { display, contentVisibility } = getComputedStyle(el);
    return { display, contentVisibility };
  });
  assert.notEqual(style.display, 'none', selector);
  assert.notEqual(style.contentVisibility, 'hidden', selector);
};

await test('a closed block stays findable and the language dropdown takes no room', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'closed-panel-');
  await page.goto(`${origin}/ru/guides/intent.html`);
  await assertSearchable(page, 'details.map-fold:not([open]) > .progress-panel__note');
  await assertSearchable(page, GROUP);
  assert.equal(await height(page), 0);
});

const checkReveal = async (page: Page, url: string, text: string) => {
  await page.goto(url);
  assert.equal(await page.$(`${MENU}[open]`), null);
  assert.equal(await height(page), 0);
  // No click, DOM search or programmatic change of the open attribute.
  await page.goto(fragment(url, text));
  await page.waitForSelector(`${MENU}[open]`, { timeout: 5000 });
  assert.ok((await height(page)) > 0);
  await page.focus(`${GROUP} a`);
  await page.keyboard.press('Escape');
  assert.equal(await page.$(`${MENU}[open]`), null);
  assert.equal(await height(page), 0);
  assert.ok(await page.$(`${MENU} summary:focus`));
};

await test('native text search opens the closed language switch in either direction', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'find-language-');
  await page.setViewport({ width: 375, height: 667 });
  for (const [locale, text] of [
    ['ru', 'English'],
    ['ru', 'עברית (HE)'],
    ['he', 'Русский'],
  ] as const) {
    await t.test(`${locale} to ${text}`, () =>
      checkReveal(page, `${origin}/${locale}/guides/intent.html`, text),
    );
  }
});

const assertNoReveal = async (page: Page, url: string, text: string) => {
  assert.equal(await page.$(`${MENU}[open]`), null);
  await page.goto(fragment(url, text));
  await assert.rejects(page.waitForSelector(`${MENU}[open]`, { timeout: 1000 }), {
    name: 'TimeoutError',
  });
  assert.equal(await height(page), 0);
};

await test('missing or hidden text does not open the menu on a built page', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'hidden-language-');
  await page.setViewport({ width: 375, height: 667 });
  const url = `${origin}/ru/guides/intent.html`;
  await page.goto(url);
  await assertSearchable(page, GROUP);
  await assertNoReveal(page, url, 'MissingLanguageForSearchControl');
  await page.goto(url);
  const style = await page.addStyleTag({
    content: `${GROUP} { content-visibility: hidden !important; }`,
  });
  await assertNoReveal(page, url, 'English');
  assert.equal(await page.$eval(GROUP, (el) => getComputedStyle(el).contentVisibility), 'hidden');
  await style.evaluate((el) => {
    el.remove();
  });
  await checkReveal(page, url, 'English');
});
