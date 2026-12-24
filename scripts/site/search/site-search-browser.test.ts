import assert from 'node:assert/strict';
import { rename } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const PAGE = 'guides/p1-zachem.html';
const WORDS = {
  ru: 'требования',
  en: 'requirements',
  he: '\u05D3\u05E8\u05D9\u05E9\u05D5\u05EA',
} as const;

/** A point of the window that lies in its padding: inside, yet on no control. */
const insideEdge = async (page: Page): Promise<[number, number]> =>
  page.$eval('.site-search-dialog', (dialog) => {
    const box = dialog.getBoundingClientRect();
    return [box.left + 4, box.top + 4] satisfies [number, number];
  });

/** The colours and spacing that another order of the cascade layers would change. */
const headerLook = async (page: Page): Promise<string[]> =>
  page.$$eval('.site-topbar a, .site-crumbs a, .site-crumbs ol', (found) =>
    found.map((element) => {
      const { color, paddingInlineStart } = getComputedStyle(element);
      return `${color} ${paddingInlineStart}`;
    }),
  );

await test('the search opens from the header, finds pages of its language and closes by Escape', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'site-search-');
  const fetched: string[] = [];
  page.on('request', (request) => fetched.push(request.url()));
  for (const [locale, word] of Object.entries(WORDS)) {
    fetched.length = 0;
    await page.goto(`${origin}/${locale}/${PAGE}`, { waitUntil: 'networkidle0' });
    const look = await headerLook(page);
    assert.deepEqual(
      fetched.filter((url) => url.includes('/pagefind/')),
      [],
      `${locale}: the index is not loaded with the page`,
    );
    await page.click('.site-search');
    await page.waitForSelector('.site-search-dialog[open] input');
    await page.type('.site-search-dialog input', word);
    await page.waitForSelector('.site-search-dialog .pagefind-ui__result-link');
    const links = await page.$$eval('.site-search-dialog .pagefind-ui__result-link', (found) =>
      found.map((link) => new URL(link.getAttribute('href') ?? '', location.href).pathname),
    );
    assert.ok(links.length > 0, `${locale}: results`);
    assert.deepEqual(
      links.filter((path) => !path.includes(`/${locale}/`)),
      [],
      `${locale}: pages of the same language`,
    );
    const titles = await page.$$eval('.site-search-dialog .pagefind-ui__result-link', (found) =>
      found.map((link) => link.textContent.trim()),
    );
    assert.deepEqual(
      titles.filter((title) => !title || title === 'undefined'),
      [],
      `${locale}: every result has its title`,
    );
    assert.deepEqual(await headerLook(page), look, `${locale}: the page keeps its look`);
    // The first Escape empties the field, the second closes; an empty field closes at once.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.equal(await page.$('.site-search-dialog[open]'), null, `${locale}: closed`);
    await page.click('.site-search');
    await page.waitForSelector('.site-search-dialog[open]');
    await page.mouse.click(...(await insideEdge(page)));
    assert.ok(await page.$('.site-search-dialog[open]'), `${locale}: a click inside keeps it`);
    // The field is empty now: one Escape is enough.
    await page.click('.site-search-dialog input');
    await page.keyboard.press('Escape');
    assert.equal(await page.$('.site-search-dialog[open]'), null, `${locale}: closed again`);
  }
});

await test('a lesson is found under its own heading', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'site-search-title-');
  await page.goto(`${origin}/ru/${PAGE}`, { waitUntil: 'networkidle0' });
  const heading = await page.$eval('h1', (found) => found.textContent.trim().replace(/\s+/gu, ' '));
  await page.click('.site-search');
  await page.waitForSelector('.site-search-dialog[open] input');
  await page.type('.site-search-dialog input', heading.split('·').at(-1) ?? heading);
  await page.waitForFunction(
    (wanted) =>
      [...document.querySelectorAll('.pagefind-ui__result-link')].some(
        (link) => link.textContent.trim().replace(/\s+/gu, ' ') === wanted,
      ),
    { timeout: 10_000 },
    heading,
  );
});

await test('a search that did not load says so and loads at the next opening', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'site-search-fail-');
  const script = join(output, 'pagefind/pagefind-ui.js');
  await rename(script, `${script}.away`);
  await page.goto(`${origin}/en/${PAGE}`, { waitUntil: 'networkidle0' });
  await page.click('.site-search');
  await page.waitForSelector('.site-search-dialog[open] [role="alert"]');
  await rename(`${script}.away`, script);
  await page.click('.site-search-dialog__close');
  await page.click('.site-search');
  await page.waitForSelector('.site-search-dialog[open] input');
});

await test('the header of a phone with large text keeps the menu, the search and the language on screen', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'site-search-phone-');
  await page.setViewport({ width: 360, height: 800 });
  for (const locale of Object.keys(WORDS)) {
    await page.goto(`${origin}/${locale}/${PAGE}`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '160%';
    });
    const header = await page.evaluate(() => {
      const parts = [
        ...document.querySelectorAll<HTMLElement>(
          '.site-topbar__identity > :is(a, button, details, .site-stages-open)',
        ),
      ].filter((part) => part.checkVisibility());
      const boxes = parts.map((part) => part.getBoundingClientRect());
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        rows: new Set(boxes.map((box) => Math.round((box.top + box.height / 2) / 8))).size,
        outside: boxes.filter((box) => box.left < 0 || box.right > innerWidth).length,
        search: document.querySelector('.site-search')?.getBoundingClientRect().width ?? 0,
      };
    });
    assert.ok(header.overflow <= 1, `${locale}: no horizontal scroll`);
    assert.equal(header.outside, 0, `${locale}: every control is on the screen`);
    assert.equal(header.rows, 1, `${locale}: one row`);
    assert.ok(header.search >= 44, `${locale}: the search is big enough to tap`);
  }
});
