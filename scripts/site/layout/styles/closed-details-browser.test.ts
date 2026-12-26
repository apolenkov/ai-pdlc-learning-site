// A closed menu must occupy no space while keeping its links in the browser's text search.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, type TestContext } from 'node:test';

import { launchTestBrowser, openBuiltSitePage } from '../../pages/browser-test-support.ts';

const PAGES = resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development');

const MARKUP = `<!doctype html><html lang="en"><head><style>%CSS%</style></head><body>
<main>
  <details class="card card--wide"><summary>Additional</summary><p id="folded-copy">If it didn't work</p></details>
  <nav class="site-topbar"><details class="language-switch"><summary>Language</summary><div role="group"><a href="#">English</a></div></details></nav>
</main></body></html>`;

interface Look {
  folded: string;
  dropdown: string;
  dropdownBox: { width: number; height: number };
}

const look = async (t: TestContext): Promise<Look> => {
  const css = await readFile(resolve(PAGES, 'tokens-base.css'), 'utf8');
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(MARKUP.replace('%CSS%', css));
  return page.evaluate(() => {
    const node = (selector: string): Element | null => document.querySelector(selector);
    const display = (selector: string): string => {
      const found = node(selector);
      return found === null ? 'missing' : getComputedStyle(found).display;
    };
    const group = node('.language-switch [role="group"]');
    const box = group === null ? { width: -1, height: -1 } : group.getBoundingClientRect();
    return {
      folded: display('#folded-copy'),
      dropdown: display('.language-switch [role="group"]'),
      dropdownBox: { width: box.width, height: box.height },
    };
  });
};

await test('a closed block stays findable, so only the top-bar dropdown leaves the boxes', async (t) => {
  const { folded, dropdown, dropdownBox } = await look(t);
  assert.notEqual(folded, 'none', 'find-in-page can open a closed block and match its text');
  assert.notEqual(dropdown, 'none', 'display: none would keep the links out of native search');
  assert.equal(dropdownBox.height, 0, 'the closed language dropdown takes no room in the bar');
});

await test('native text search opens the closed language switch in either direction', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'find-language-');
  await page.setViewport({ width: 375, height: 667 });
  const menu = 'details.language-switch';
  const group = `${menu} [role="group"]`;
  const height = () => page.$eval(group, (el) => el.getBoundingClientRect().height);
  for (const [locale, text] of [
    ['ru', 'English'],
    ['he', 'Русский'],
  ] as const) {
    await t.test(locale, async () => {
      const url = `${origin}/${locale}/guides/intent.html`;
      await page.goto(url);
      assert.equal(await page.$(`${menu}[open]`), null);
      const closedHeight = await height();
      // No click, DOM search or programmatic change of the open attribute.
      await page.goto(`${url}#:~:text=${encodeURIComponent(text)}`);
      await page.waitForSelector(`${menu}[open]`, { timeout: 5000 });
      assert.equal(closedHeight, 0);
      assert.ok((await height()) > 0);
      await page.focus(`${group} a`);
      await page.keyboard.press('Escape');
      assert.equal(await page.$(`${menu}[open]`), null);
      assert.equal(await height(), 0);
      assert.ok(await page.$(`${menu} summary:focus`));
    });
  }
});
