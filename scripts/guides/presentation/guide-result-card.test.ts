import assert from 'node:assert/strict';
import test from 'node:test';

import { renderHero } from '../../../docs/pages/sdlc-development/guides/renderer/page/hero.ts';
import { openBuiltSitePage } from '../../site/pages/browser-test-support.ts';
import { resultMarkup } from '../lesson-page.ts';

/**
 * Owner finding (pack14, design review): the hero card "Observable result" turned a long
 * `stage.output` paragraph into one bold `<strong>` run (up to 14 lines at 1440). The renderer now
 * marks a long result with `data-output="long"` and guide.css sets it as an explanation; authored
 * short `<strong>` runs on the course map stay untouched. These checks pin the boundary (120
 * characters stay an accent phrase, 121 becomes a paragraph) and the rendered look, so removing
 * either fails here.
 */
const heroWith = (output: string) => renderHero('3', { title: 'Шаг 3', summary: '', output });

await test('a result of exactly 120 characters stays an accent phrase without the long marker', () => {
  const output = 'я'.repeat(120);
  const hero = heroWith(output);
  assert.equal(hero.output, output, 'the result text is passed through unchanged');
  assert.equal(
    resultMarkup(hero),
    `<strong>${output}</strong>`,
    'a 120-character result must not be marked as long',
  );
});

await test('a result of 121 characters is marked as long and keeps its text', () => {
  const output = 'я'.repeat(121);
  const hero = heroWith(output);
  assert.equal(hero.output, output, 'the result text is passed through unchanged');
  assert.equal(
    resultMarkup(hero),
    `<strong data-output="long">${output}</strong>`,
    'a 121-character result is an explanation',
  );
});

await test('a long result reads as an ordinary body paragraph, not as an accent heading', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-result-');
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${origin}/en/guides/o1-observation.html`, { waitUntil: 'load' });
  const look = await page.evaluate(() => {
    const long = document.querySelector('.proof strong[data-output="long"]');
    if (!long) throw new Error('the long result is missing');
    const style = getComputedStyle(long);
    const body = getComputedStyle(document.body);
    return {
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      color: style.color,
      bodySize: body.fontSize,
      bodyColor: body.color,
    };
  });
  assert.equal(look.fontSize, look.bodySize, 'the long result uses the body text size');
  assert.equal(look.fontWeight, '400', 'the long result is not bold');
  assert.equal(look.color, look.bodyColor, 'the long result uses the main text colour');
});
