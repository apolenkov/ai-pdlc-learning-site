// Browser test: the closing rule of `tokens-base.css` must hide only the top-bar language dropdown.
// A browser's find-in-page opens a closed <details> itself but never matches text inside a
// `display: none` subtree, so every other closed block has to keep its content laid out.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, type TestContext } from 'node:test';

import { launchTestBrowser } from '../../pages/browser-test-support.ts';

const PAGES = resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development');

const MARKUP = `<!doctype html><html lang="en"><head><style>%CSS%</style></head><body>
<main>
  <details class="card card--wide"><summary>Additional</summary><p id="folded-copy">If it didn't work</p></details>
  <nav class="site-topbar"><details class="language-switch"><summary>Language</summary><div role="group"><a href="#">English</a></div></details></nav>
</main></body></html>`;

const displays = async (t: TestContext): Promise<Record<string, string>> => {
  const css = await readFile(resolve(PAGES, 'tokens-base.css'), 'utf8');
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(MARKUP.replace('%CSS%', css));
  return page.evaluate(() => {
    const display = (selector: string): string => {
      const node = document.querySelector(selector);
      return node === null ? 'missing' : getComputedStyle(node).display;
    };
    return {
      folded: display('#folded-copy'),
      dropdown: display('.language-switch [role="group"]'),
    };
  });
};

await test('a closed block stays findable, so only the top-bar dropdown leaves the boxes', async (t) => {
  const { folded, dropdown } = await displays(t);
  assert.notEqual(folded, 'none', 'find-in-page can open a closed block and match its text');
  assert.equal(dropdown, 'none', 'the closed language dropdown takes no room in the bar');
});
