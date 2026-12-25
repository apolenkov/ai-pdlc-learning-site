import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { withoutTags } from '../../../lib/html-text.ts';
import { openBuiltSitePage } from '../../pages/browser-test-support.ts';
import { readAnalyticsDeck } from './analytics-deck-source.ts';

// 768px sits between the phone and desktop layouts, where these blocks broke words between
// letters. The tests pin the layout rules that keep a word whole at 768 and check the width budget
// against the container widths measured in headless Chrome (768x1024 window, 20.10.2026).
const pages = new URL('../../../../docs/pages/sdlc-development/', import.meta.url);
const read = async (name: string): Promise<string> =>
  (await readFile(new URL(name, pages), 'utf8')).replace(/\u00a0|\\u00a0/gu, ' ');

const plain = (html: string): string =>
  withoutTags(html)
    .replace(/&nbsp;|\\u00a0/gu, ' ')
    .replace(/&laquo;/gu, '«')
    .replace(/&raquo;/gu, '»')
    .trim();

/** Cyrillic advance in em at the page font: a letter or a digit 0.55, narrow punctuation 0.28. */
const NARROW = /[\s.,;:·\-–—()«»"'/!?]/u;
const estimate = (text: string, size: number): number =>
  Array.from(text).reduce((sum, char) => sum + (NARROW.test(char) ? 0.28 : 0.55), 0) * size;
const longestWord = (text: string, size: number, breaks = /\s+/u): number =>
  Math.max(
    0,
    ...plain(text)
      .split(breaks)
      .filter(Boolean)
      .map((word) => estimate(word, size)),
  );

/** How one character changes the brace depth: +1 opens, -1 closes, anything else keeps it. */
const BRACE_DEPTH: Readonly<Record<string, number>> = { '{': 1, '}': -1 };

const media = (source: string, query: string): string => {
  const start = source.indexOf(`@media (${query}) {`);
  if (start < 0) return '';
  const open = source.indexOf('{', start);
  let depth = 0;
  // The first character is the `{` at `open`, so the depth reaches 0 only when a `}` closes the block.
  for (let index = open; index < source.length; index += 1) {
    depth += BRACE_DEPTH[source[index] ?? ''] ?? 0;
    if (depth === 0) return source.slice(open + 1, index);
  }
  return '';
};

/** The columns of a course figure table: the longest unbreakable word in each column. */
const tableColumns = (
  source: string,
  caption: string,
  options: { count?: number; breaks?: RegExp } = {},
): number[] => {
  const count = options.count ?? 3;
  const breaks = options.breaks ?? /\s+/u;
  const html = source.replace(/\\u00a0/gu, ' ').replace(/&nbsp;/gu, ' ');
  const captionAt = html.indexOf(caption);
  assert.ok(captionAt > 0, `${caption} is in the course sources`);
  const start = html.lastIndexOf('<table class="course-figure__table" tabindex="0">', captionAt);
  const end = html.indexOf('</table>', captionAt);
  assert.ok(start >= 0 && end > start, `${caption}: the table markup is found`);
  const columns: number[][] = Array.from({ length: count }, () => []);
  for (const row of html.slice(start, end).matchAll(/<tr>([\s\S]*?)<\/tr>/gu)) {
    const cells = [...(row[1] ?? '').matchAll(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gu)];
    if (cells.length === columns.length)
      cells.forEach(([, cell], index) => columns[index]?.push(longestWord(cell ?? '', 15, breaks)));
  }
  return columns.map((column) => Math.max(...column));
};

const guideReview = await read(
  'guides/content/stage-3-star/review/stage-3-star-review-step-check.ts',
);
const guideTeam = await read('guides/content/stage-4-team/stage-4-team-step-timeline.ts');
const guideStandard = await read('guides/content/stage-sdd/stage-sdd-steps-standard.ts');
const deck = readAnalyticsDeck();

await test('a course table wraps its words and scrolls inside its own box on narrow screens', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-tables-');
  await page.setViewport({ width: 768, height: 1024 });
  await page.goto(`${origin}/ru/guides/s4-team.html`, { waitUntil: 'load' });
  const table = await page.evaluate(() => {
    const element = document.querySelector('.course-figure__table');
    const cell = element?.querySelector('th, td');
    if (!element || !cell) throw new Error('a course table is missing');
    const style = getComputedStyle(element);
    return {
      display: style.display,
      overflowX: style.overflowX,
      cellWrap: getComputedStyle(cell).overflowWrap,
      pageFits: document.documentElement.scrollWidth <= innerWidth + 1,
    };
  });
  assert.equal(table.display, 'block', 'a table wider than the figure scrolls inside it');
  assert.equal(table.overflowX, 'auto', 'a table wider than the figure scrolls inside it');
  assert.equal(table.cellWrap, 'normal', 'a table cell must not cut a word between letters');
  assert.equal(table.pageFits, true, 'the scrolling table does not widen the page');
});

await test('the two wide course tables need less than the figure width at 768', () => {
  // The figure content is 554px wide in a 768px window (measured in headless Chrome), and every
  // column keeps 12px of padding on each side: 3 columns x 24px = 72px.
  const figure = 554;
  const padding = 3 * 24;
  for (const [source, caption] of [
    [guideReview, 'Замысел 2 · замечание модели'],
    [guideStandard, 'Что задаёт стандарт и где это в курсе'],
  ] as const) {
    const columns = tableColumns(source, caption);
    assert.equal(columns.length, 3, caption);
    const needed = columns.reduce((sum, width) => sum + width, padding);
    assert.ok(needed <= figure, `${caption}: ${Math.round(needed)}px > ${figure}px`);
  }
});

await test('no column of the four-column team table takes more than half of a tablet page', () => {
  const columns = tableColumns(guideTeam, 'Кто ведёт каждый этап', {
    count: 4,
    breaks: /[\s-]+/u,
  });
  assert.equal(columns.length, 4, 'the team table has four columns');
  assert.ok(columns.every((width) => width > 0 && width < 554 / 2));
});

await test('the analytics deck gives the seven stages two rows of readable width at 768', () => {
  const tablet = media(deck, 'max-width: 1023px');
  assert.match(tablet, /\.local-flow \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); \}/u);
  assert.match(tablet, /\.level-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/u);
  assert.match(
    tablet,
    /\.process-matrix-head, \.process-matrix-row \{ grid-template-columns: minmax\(7\.5rem, \.8fr\)/u,
    'the layer label column is wide enough for «спецификация»',
  );
  assert.match(
    tablet,
    /ga[p]*: var\(--space-1\); \}/u,
    'the matrix columns give back the gap width',
  );
  assert.match(
    tablet,
    /\.process-tile, \.process-layer-label \{ padding: var\(--space-2\) var\(--space-1\); \}/u,
    'the tiles spend the horizontal padding on their text',
  );
  const band = media(deck, 'min-width: 1024px) and (max-width: 1180px');
  assert.match(band, /\.local-flow \.stage \{ padding-inline: var\(--space-2\); \}/u);
});

await test('the analytics stage words and the layer label fit their boxes at 768', () => {
  // A stage is 153.4px wide in a 768px window, minus 8px padding and 1px border on each side.
  const stage = 153.4 - 2 * 8 - 2;
  for (const [, text] of deck.matchAll(/<span class="stage-label">([^<]*)<\/span>/gu))
    assert.ok(estimate(text ?? '', 12) <= stage, `stage word ${text ?? ''}`);
  // The layer column starts at 7.5rem = 120px, minus 4px padding on each side.
  const label = 120 - 2 * 4;
  assert.ok(longestWord('02 · спецификация', 12.8) <= label);
});

await test('the scales page formerly checked at 768 px is absent from the source tree', async () => {
  await assert.rejects(access(new URL('environment-scales.html', pages)), { code: 'ENOENT' });
});
