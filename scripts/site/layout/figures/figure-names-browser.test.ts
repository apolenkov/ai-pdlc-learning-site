import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../../pages/browser-test-support.ts';
import { applyTextScale, installPhoneText, setPhoneWidth } from '../phone/phone-text-probe.ts';

/** A hash of 40 hexadecimal digits, alone or after `SHA=`, is wider than a phone line: it may wrap. */
const HASH = /^(?:[A-Z]+=)?[0-9a-f]{40}$/u;

/** Code whose letters the browser may split with a hyphen of its own. */
const hyphenated = (page: Page): Promise<string[]> =>
  page.$$eval('main :is(code, code *, pre, pre *, kbd)', (nodes) =>
    nodes
      .filter((node) => getComputedStyle(node).hyphens === 'auto')
      .map((node) => node.textContent.trim().slice(0, 60)),
  );

/** Parts of the file names on the screen that stand on two lines, and how many parts were looked at. */
const cutParts = (page: Page): Promise<{ seen: number; cut: string[] }> =>
  page.evaluate(() => {
    const linesOf = (node: Node, start: number, length: number): number => {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + length);
      return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
    };
    const partsOf = (node: Node) =>
      [...(node.textContent ?? '').matchAll(/[^\s/_-]+/gu)].map((match) => ({
        part: match[0],
        lines: linesOf(node, match.index, match[0].length),
      }));
    for (const fold of document.querySelectorAll<HTMLDetailsElement>('main details'))
      fold.open = true;
    const shown = [...document.querySelectorAll('.course-figure__flow code, code.code--long')]
      .flatMap((code) => [...code.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE))
      .flatMap(partsOf)
      .filter(({ lines }) => lines > 0);
    return { seen: shown.length, cut: shown.filter((s) => s.lines > 1).map(({ part }) => part) };
  });

await test('no file name is cut inside on a phone of 360 px with the text at 160 %', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-figure-names-');
  await installPhoneText(page);
  await setPhoneWidth(page, 360);
  for (const language of ['ru', 'en', 'he'])
    for (const lesson of ['s3-openspec', 's4-team']) {
      await page.goto(`${origin}/${language}/guides/${lesson}.html`, { waitUntil: 'load' });
      await applyTextScale(page, 'adjust', 160);
      const { seen, cut } = await cutParts(page);
      assert.ok(seen > 0, `${language} ${lesson}: names are found`);
      assert.deepEqual(
        cut.filter((part) => !HASH.test(part)),
        [],
        `${language} ${lesson}`,
      );
      assert.deepEqual(await hyphenated(page), [], `${language} ${lesson}: no added hyphen`);
    }
});
