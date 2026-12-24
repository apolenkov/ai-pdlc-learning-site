import assert from 'node:assert/strict';
import test from 'node:test';

import { openBuiltSitePage } from '../../pages/browser-test-support.ts';

await test('a long step example title wraps instead of being cut off', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'example-toolbar-');
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${origin}/ru/guides/s1-git.html`, { waitUntil: 'load' });
  const titles = await page.evaluate(() =>
    [...document.querySelectorAll('.step-example > .example-toolbar > :first-child')].map(
      (node) => {
        const style = getComputedStyle(node);
        const box = node.getBoundingClientRect();
        return {
          text: node.textContent ?? '',
          overflowWrap: style.overflowWrap,
          whiteSpace: style.whiteSpace,
          overflow: style.overflow,
          textOverflow: style.textOverflow,
          fits: node.scrollWidth <= node.clientWidth + 1,
          visible: box.width > 0,
        };
      },
    ),
  );
  assert.ok(titles.some((title) => title.visible && title.text.length > 0));
  for (const title of titles.filter((item) => item.visible)) {
    assert.ok(
      title.overflowWrap === 'anywhere' || title.overflowWrap === 'break-word',
      `${title.text}: the title can wrap`,
    );
    assert.equal(title.whiteSpace, 'normal', `${title.text}: the title wraps`);
    assert.equal(title.fits, true, `${title.text}: the title is not cut off`);
    assert.notEqual(title.textOverflow, 'ellipsis', `${title.text}: no ellipsis`);
  }
});
