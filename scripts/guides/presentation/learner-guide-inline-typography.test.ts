import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

import { countOf } from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { truncateContext } from '../../../docs/pages/sdlc-development/guides/renderer/copy-buttons.ts';
import {
  keepFlagsTogether,
  splitFlags,
  tightenCodePunctuation,
} from '../../../docs/pages/sdlc-development/guides/renderer/inline-code.ts';
import { renderLesson } from '../../../docs/pages/sdlc-development/guides/renderer/lesson.ts';
import { guideContent } from '../guide-content.ts';
import { GUIDE_IDS, renderGuide } from '../learner-guide-test-support.ts';
import { mediaBlock, rule } from '../../lib/css-test-support.ts';

const lines = (count: number): string => countOf(count, '# строка|# строки|# строк');

await test('a count picks the Russian noun form: 1, 2–4, 5–20, 21, 22–24, 11–14', () => {
  assert.equal(lines(1), '1 строка');
  assert.equal(lines(2), '2 строки');
  assert.equal(lines(4), '4 строки');
  assert.equal(lines(5), '5 строк');
  assert.equal(lines(11), '11 строк');
  assert.equal(lines(12), '12 строк');
  assert.equal(lines(14), '14 строк');
  assert.equal(lines(20), '20 строк');
  assert.equal(lines(21), '21 строка');
  assert.equal(lines(22), '22 строки');
  assert.equal(lines(42), '42 строки');
  assert.equal(lines(111), '111 строк');
  assert.equal(lines(0), '0 строк');
});

await test('«Показать полностью» carries the right noun form for every long example', async () => {
  let seen = 0;
  for (const id of GUIDE_IDS) {
    const html = await renderGuide(id);
    for (const match of html.matchAll(/Показать полностью · (\d+) ([а-я]+)</gu)) {
      seen += 1;
      assert.equal(`${match[1]} ${match[2]}`, lines(Number(match[1])), `${id}: ${match[0]}`);
    }
  }
  assert.ok(seen > 0, 'at least one long example renders the label');
});

await test('a count in English has one form for one and one for the rest', () => {
  assert.equal(countOf(1, '# line|# lines'), '1 line');
  for (const count of [0, 2, 5, 11, 21])
    assert.equal(countOf(count, '# line|# lines'), `${count} lines`);
});

await test('a command flag is one part, so it cannot wrap between its dashes', () => {
  assert.deepEqual(splitFlags('openspec init --tools none'), [
    'openspec init ',
    '--tools',
    ' none',
  ]);
  assert.deepEqual(splitFlags('git commit --no-verify -m x'), [
    'git commit ',
    '--no-verify',
    ' -m x',
  ]);
  assert.deepEqual(splitFlags('add-reset-and-years-term'), ['add-reset-and-years-term']);
  assert.deepEqual(splitFlags('a--b'), ['a--b']);
  assert.deepEqual(splitFlags('git add -- file'), ['git add ', '--', ' file']);
  assert.deepEqual(splitFlags('x ---y'), ['x ---y']);
  assert.deepEqual(splitFlags('--change x --description y'), [
    '',
    '--change',
    ' x ',
    '--description',
    ' y',
  ]);
});

await test('a terminal caption is cut at a word boundary, never inside a name or a flag', () => {
  assert.equal(truncateContext('git status'), 'git status');
  assert.equal(
    truncateContext('openspec new change add-reset-and-years-term --description "x"'),
    'openspec new change add-reset-and-years-term…',
  );
  assert.equal(truncateContext('x'.repeat(60)), `${'x'.repeat(41)}…`);
});

await test('the preparation card is marked, so its two paragraphs get spacing', async () => {
  for (const id of GUIDE_IDS) {
    const html = await renderGuide(id);
    assert.match(
      html,
      /<section class="card card--prep[^"]*"[^>]*><details class="prep-panel"><summary><h2>Перед началом<\/h2><\/summary>/u,
      id,
    );
  }
});

await test('a lesson keeps its flags whole and its chips tight before punctuation', () => {
  const { body } = renderLesson(guideContent, '3', '');
  assert.match(body, /<span class="nobr-flag">--[a-z-]+<\/span>/u);
  assert.match(body, /<code class="code--tight">[^<]+<\/code>[:;,.!?)»]/u);
});

const ENHANCEMENTS =
  'docs/pages/sdlc-development/guides/learning-enhancements/08-course-map-and-rhythm.css';

await test('the scheme hint scrolls with each scrolling viewport on phones and tablets', async () => {
  const css = await readFile(ENHANCEMENTS, 'utf8');
  const phone = rule(
    mediaBlock(css, /max-width:\s*719px/u),
    /\.course-figure__viewport[^{]*::before/u,
  );
  assert.match(phone.body, /content:\s*var\(--caption-wide-diagram\)/u);
  assert.match(phone.body, /position:\s*sticky/u);
  assert.match(
    phone.selector,
    /:not\(:has\(> table\)\)/u,
    'a viewport around a table gets no scheme label: the table carries its own',
  );
  assert.match(
    phone.selector,
    /\.layout-shift__narrow/u,
    'the narrow-layout scheme fits the phone, so it is never called wider than the screen',
  );
  assert.match(
    mediaBlock(css, /min-width:\s*720px.*max-width:\s*1040px/u),
    /\.course-figure__viewport[^{]*::before\s*\{[^}]*var\(--caption-wide-diagram\)/u,
    'the tablet range keeps the scheme hint: the column is still narrower than the scheme',
  );
  assert.equal(
    (css.match(/\.course-figure__viewport[^{]*::before/gu) ?? []).length,
    2,
    'exactly two scheme-hint ranges: the phone one and the tablet one',
  );
  assert.doesNotMatch(
    css,
    /\.course-figure:has\(\.course-figure__viewport\)::before/u,
    'the figure-level hint falls into the tail of a stepper grid',
  );
});

await test('a caption drawn by the style is in the language of the page', async () => {
  const css = await readFile(ENHANCEMENTS, 'utf8');
  const captions = {
    ':root': ['The diagram is wider than the screen', 'The table is wider than the screen'],
    ':root:lang(ru)': ['Схема шире экрана', 'Таблица шире экрана'],
    ':root:lang(he)': ['התרשים רחב מהמסך', 'הטבלה רחבה מהמסך'],
  };
  for (const [selector, [diagram, table]] of Object.entries(captions)) {
    const line = css.split('\n').find((item) => item.startsWith(`${selector} { --caption`)) ?? '';
    assert.ok(line.includes(`--caption-wide-diagram: "${diagram}`), selector);
    assert.ok(line.includes(`--caption-wide-table: "${table}`), selector);
  }
});

await test('a wide table gets its own hint on the scrolling table, not on the viewport', async () => {
  const css = await readFile(ENHANCEMENTS, 'utf8');
  const table = rule(
    mediaBlock(css, /max-width:\s*554px/u),
    /\.course-figure__table[^{]*::before/u,
  );
  assert.match(table.body, /content:\s*var\(--caption-wide-table\)/u);
  assert.match(table.body, /position:\s*sticky/u);
  assert.doesNotMatch(table.selector, /viewport/u, 'the hint lives on the scrolling table itself');
  assert.equal(
    (css.match(/\.course-figure__table[^{]*::before/gu) ?? []).length,
    1,
    'one table-hint rule: a table never shows two labels',
  );
});

await test('the inline-code and preparation rules ship with the stylesheet', async () => {
  const css = await readFile(ENHANCEMENTS, 'utf8');
  assert.match(css, /\.nobr-flag\s*\{\s*white-space:\s*nowrap/u);
  assert.match(css, /code\.code--tight\s*\{\s*padding-right:/u);
  assert.match(css, /\.prep-panel > p \+ p\s*\{\s*margin-top:/u);
});

await test('the long-example label keeps its number and noun together', async () => {
  const html = await renderGuide('2');
  assert.match(html, /Показать полностью · \d+ [а-я]+</u);
  const source = await readFile('docs/pages/sdlc-development/guides/renderer/examples.ts', 'utf8');
  assert.match(source, /· \$\{countOf\(lines\.length, '#(?:\\u00a0|\u00a0)/u);
});

await test('a wrapped step-toc link keeps its number on the first line', async () => {
  const css = await readFile(
    'docs/pages/sdlc-development/guides/learning-enhancements/05-route-navigation-and-gitlab-panels.css',
    'utf8',
  );
  assert.match(
    css,
    /\.step-toc a\{display:block;/u,
    'an inline-block link puts the marker on its last line',
  );
});

await test('a flag is wrapped in text and code but never inside an svg, a script or an attribute', () => {
  assert.equal(
    keepFlagsTogether('<figcaption title="x --tools">openspec init --tools none</figcaption>'),
    '<figcaption title="x --tools">openspec init <span class="nobr-flag">--tools</span> none</figcaption>',
  );
  for (const html of [
    '<svg><text>openspec init --tools none</text></svg>',
    '<style>:root{--ink:#000}</style>',
    '<!-- --tools -->',
  ])
    assert.equal(keepFlagsTogether(html), html);
  assert.match(keepFlagsTogether('<svg><path/></svg><p>--all</p>'), /nobr-flag/u);
});

await test('only an inline chip right before punctuation loses its right padding', () => {
  assert.equal(
    tightenCodePunctuation('<code>AGENTS.md</code>: правила, <code class="x">a</code>.'),
    '<code class="code--tight">AGENTS.md</code>: правила, <code class="x code--tight">a</code>.',
  );
  for (const html of [
    '<code>AGENTS.md</code> — правила',
    '<code>a</code><b>:</b>',
    '<pre><code>git status</code>: x</pre>',
  ])
    assert.equal(tightenCodePunctuation(html), html);
});
