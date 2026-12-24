import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  applyTextScale,
  installPhoneText,
  phoneProblems,
  setPhoneWidth,
} from '../layout/phone/phone-text-probe.ts';
import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const LIST = '#site-stages';
const LINKS = 15;

const listState = (page: Page) =>
  page.evaluate((selector) => {
    const list = document.querySelector<HTMLElement>(selector);
    if (!list) throw new Error('The menu has no list of stages');
    const links = [...list.querySelectorAll('a')].filter((link) => link.checkVisibility());
    const box = list.getBoundingClientRect();
    return {
      open: list.checkVisibility(),
      links: links.length,
      low: links.filter((link) => link.getBoundingClientRect().height < 44).length,
      inside: box.left >= 0 && box.right <= document.documentElement.clientWidth,
      focus: document.activeElement?.className ?? '',
    };
  }, LIST);

await test('the stages list opens and closes from the keyboard on a computer', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'stages-menu-');
  for (const locale of ['en', 'he'])
    for (const width of [760, 1440]) {
      const label = `${locale} at ${width}`;
      await page.setViewport({ width, height: 900 });
      await page.goto(`${origin}/${locale}/guides/s2-review.html`, { waitUntil: 'load' });
      assert.equal((await listState(page)).open, false, `${label}: closed first`);
      await page.focus('.site-stages-open');
      await page.keyboard.press('Enter');
      const { focus, ...open } = await listState(page);
      assert.deepEqual(open, { open: true, links: LINKS, low: 0, inside: true }, label);
      assert.equal(focus, 'site-stages-open', `${label}: the focus stays on the button`);
      await page.keyboard.press('Tab');
      assert.equal((await listState(page)).focus, 'site-stages__prep', `${label}: first link`);
      await page.keyboard.press('Escape');
      const closed = await listState(page);
      assert.deepEqual([closed.open, closed.focus], [false, 'site-stages-open'], label);
    }
});

await test('on a phone the common menu shows the stages with large links and whole words', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'stages-menu-phone-');
  await installPhoneText(page);
  for (const locale of ['en', 'ru', 'he'])
    for (const path of ['guides/index.html', 'architecture-maturity-map.html']) {
      await setPhoneWidth(page, 360);
      await page.goto(`${origin}/${locale}/${path}`, { waitUntil: 'load' });
      await page.click('.site-nav-more');
      assert.deepEqual(
        await listState(page),
        { open: true, links: LINKS, low: 0, inside: true, focus: 'site-nav-more' },
        `${locale}/${path}`,
      );
      await applyTextScale(page, 'adjust', 160);
      assert.deepEqual(await phoneProblems(page, 'adjust'), [], `${locale}/${path} at 160 %`);
    }
});

await test('the part switch stays on course pages and leaves the lessons of a phone', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'part-switch-');
  const shown = async (path: string, width: number): Promise<boolean> => {
    await setPhoneWidth(page, width);
    await page.goto(`${origin}/en/${path}`, { waitUntil: 'load' });
    return page.$eval('.part-switch', (block) => block.checkVisibility());
  };
  for (const path of ['guides/intent.html', 'guides/t1-testing.html', 'testing-maturity-map.html'])
    assert.equal(await shown(path, 360), true, path);
  for (const path of ['guides/i1-effect.html', 'guides/s4b-legacy.html'])
    assert.equal(await shown(path, 360), false, path);
});
