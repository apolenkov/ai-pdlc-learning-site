import assert from 'node:assert/strict';
import test from 'node:test';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const PAGE = 'guides/p1-zachem.html';
const WORDS = {
  ru: 'требования',
  en: 'requirements',
  he: '\u05D3\u05E8\u05D9\u05E9\u05D5\u05EA',
} as const;

await test('the search opens from the header, finds pages of its language and closes by Escape', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'site-search-');
  const fetched: string[] = [];
  page.on('request', (request) => fetched.push(request.url()));
  for (const [locale, word] of Object.entries(WORDS)) {
    fetched.length = 0;
    await page.goto(`${origin}/${locale}/${PAGE}`, { waitUntil: 'networkidle0' });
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
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.equal(await page.$('.site-search-dialog[open]'), null, `${locale}: closed`);
  }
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
