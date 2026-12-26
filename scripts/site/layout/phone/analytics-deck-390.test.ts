import assert from 'node:assert/strict';
import test from 'node:test';

import { openBuiltSitePage } from '../../pages/browser-test-support.ts';
import { readAnalyticsDeck } from './analytics-deck-source.ts';

const DECK = readAnalyticsDeck();

/** How one character changes the brace depth: +1 opens, -1 closes, anything else keeps it. */
const BRACE_DEPTH: Readonly<Record<string, number>> = { '{': 1, '}': -1 };

/** Body of the first `@media <query> { ... }` block, found by brace balance. */
const mediaBlock = (css: string, query: string): string => {
  const start = css.indexOf(`@media ${query} {`);
  assert.notEqual(start, -1, `no @media ${query} block`);
  const open = css.indexOf('{', start);
  let depth = 0;
  // The first character is the `{` at `open`, so the depth reaches 0 only when a `}` closes the block.
  for (let i = open; i < css.length; i += 1) {
    depth += BRACE_DEPTH[css[i] ?? ''] ?? 0;
    if (depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`unclosed @media ${query} block`);
};

/** Declarations of the first rule whose selector is exactly `selector` inside `css`. */
const rule = (css: string, selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  assert.notEqual(at, -1, `no rule ${selector}`);
  return css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
};

await test('analytics deck: mini-card rows become one column on a phone (390 finding M1)', () => {
  const phone = mediaBlock(DECK, '(max-width: 560px)');
  assert.match(
    rule(phone, '.evidence-strip, .meta-flow'),
    /grid-template-columns:\s*minmax\(0,\s*1fr\);/u,
  );
  assert.match(rule(phone, '.meta-flow > span'), /transform:\s*rotate\(90deg\)/u);
});

await test('analytics deck: the three-column rows stay three columns above the phone breakpoint', () => {
  assert.match(
    rule(DECK, '.meta-flow'),
    /grid-template-columns:\s*minmax\(0, 1fr\) auto minmax\(0, 1fr\) auto minmax\(0, 1fr\)/u,
  );
  assert.match(
    rule(DECK, '.evidence-strip'),
    /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/u,
  );
});

await test('analytics deck: the collapsed counter stays centred, keeps its gap and fits a narrow phone', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'analytics-deck-390-');
  await page.setViewport({ width: 320, height: 800 });
  await page.goto(`${origin}/ru/analytics-process-sdd.html`, { waitUntil: 'load' });
  const measured = await page.evaluate(() => {
    const counter = document.querySelector<HTMLElement>('.counter');
    const actions = counter?.closest<HTMLElement>('.site-page-actions');
    if (!counter || !actions) throw new Error('missing deck counter');
    const counterRect = counter.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(counter);
    const textRect = range.getBoundingClientRect();
    const counterStyle = getComputedStyle(counter);
    const actionsStyle = getComputedStyle(actions);
    return {
      display: counterStyle.display,
      alignItems: counterStyle.alignItems,
      justifyContent: counterStyle.justifyContent,
      gap: Number.parseFloat(actionsStyle.columnGap || actionsStyle.gap),
      textCentre: (textRect.top + textRect.bottom) / 2,
      counterCentre: (counterRect.top + counterRect.bottom) / 2,
      clipped: counter.scrollWidth > counter.clientWidth + 1,
      outside: [...actions.children]
        .filter((child) => child.checkVisibility())
        .map((child) => child.getBoundingClientRect())
        .filter(({ left, right }) => left < 0 || right > innerWidth)
        .map(({ left, right }) => `${left}..${right}`),
    };
  });
  assert.equal(measured.display, 'flex');
  assert.equal(measured.alignItems, 'center');
  assert.equal(measured.justifyContent, 'center');
  assert.ok(measured.gap >= 8, `gap ${measured.gap}px`);
  assert.deepEqual(measured.outside, [], 'every visible part of the row is on the screen');
  assert.ok(Math.abs(measured.textCentre - measured.counterCentre) <= 1, 'counter text is centred');
  assert.equal(measured.clipped, false);
});

await test('analytics deck: the «Проверка» label of the process matrix lines up with its neighbours on a phone (C3)', () => {
  const phone = mediaBlock(DECK, '(max-width: 720px)');
  assert.match(
    rule(phone, '.process-tile-pair[data-label]::before'),
    /padding-inline:\s*var\(--space-2\);/u,
  );
});
