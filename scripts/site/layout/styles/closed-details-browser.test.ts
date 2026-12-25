// Browser test: the closing rule of `tokens-base.css` must hide only the top-bar language dropdown.
// A browser's find-in-page opens a closed <details> itself but never matches text inside a
// `display: none` subtree, so every closed block keeps its content out of `display: none`:
// the top-bar dropdown leaves the boxes through `content-visibility: hidden`, which find-in-page
// can still reveal.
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
  assert.notEqual(
    dropdown,
    'none',
    'find-in-page also matches the language items: the dropdown hides by content-visibility, not display',
  );
  assert.equal(dropdownBox.height, 0, 'the closed language dropdown takes no room in the bar');
});
