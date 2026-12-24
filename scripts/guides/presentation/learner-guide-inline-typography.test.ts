import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { countOf } from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { renderLesson } from '../../../docs/pages/sdlc-development/guides/renderer/page/lesson.ts';
import { truncateContext } from '../../../docs/pages/sdlc-development/guides/renderer/text/copy-buttons.ts';
import {
  keepFlagsTogether,
  splitFlags,
  tightenCodePunctuation,
} from '../../../docs/pages/sdlc-development/guides/renderer/text/inline-code.ts';
import { openBuiltSitePage } from '../../site/pages/browser-test-support.ts';
import { guideContent } from '../guide-content.ts';
import { GUIDE_IDS, renderGuide } from '../learner-guide/learner-guide-test-support.ts';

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
  'docs/pages/sdlc-development/guides/learning-enhancements/10-reading-blocks.css';

await test('the scheme and table hints are measured inside narrow scrolling figures', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-hints-');
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${origin}/ru/guides/s1-git.html`, { waitUntil: 'load' });
  const diagram = await page.evaluate(() => {
    const viewport = [...document.querySelectorAll('.course-figure__viewport')].find(
      (node) => node.querySelector('svg') !== null,
    );
    if (!viewport) throw new Error('a diagram viewport is missing');
    const before = getComputedStyle(viewport, '::before');
    return { content: before.content, position: before.position };
  });
  assert.match(diagram.content, /Схема шире экрана/u);
  assert.equal(diagram.position, 'sticky');

  await page.goto(`${origin}/ru/guides/p1-zachem.html`, { waitUntil: 'load' });
  const table = await page.evaluate(() => {
    const element = document.querySelector('.course-figure__table');
    if (!element) throw new Error('a wide table is missing');
    const before = getComputedStyle(element, '::before');
    return { content: before.content, position: before.position };
  });
  assert.match(table.content, /Таблица шире экрана/u);
  assert.equal(table.position, 'sticky');

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${origin}/ru/guides/s1-git.html`, { waitUntil: 'load' });
  const wide = await page.evaluate(() => {
    const viewport = [...document.querySelectorAll('.course-figure__viewport')].find(
      (node) => node.querySelector('svg') !== null,
    );
    if (!viewport) throw new Error('a diagram viewport is missing');
    return getComputedStyle(viewport, '::before').content;
  });
  assert.equal(wide, 'none', 'the wide reading column needs no scroll hint');
});

await test('a caption drawn by the style is in the language of the page', async () => {
  const css = await readFile(ENHANCEMENTS, 'utf8');
  const captions = {
    ':root': ['The diagram is wider than the screen', 'The table is wider than the screen'],
    ':root:lang(ru)': ['Схема шире экрана', 'Таблица шире экрана'],
    ':root:lang(he)': ['התרשים רחב מהמסך', 'הטבלה רחבה מהמסך'],
  };
  for (const [selector, [diagram, table]] of Object.entries(captions)) {
    const at = css.indexOf(`${selector} {`);
    assert.ok(at >= 0, selector);
    const block = css.slice(at, css.indexOf('}', at));
    assert.ok(block.includes(`--caption-wide-diagram: '${diagram}`), selector);
    assert.ok(block.includes(`--caption-wide-table: '${table}`), selector);
  }
});

await test('the inline-code and preparation rules ship with the stylesheet', async () => {
  const css = await readFile(ENHANCEMENTS, 'utf8');
  assert.match(css, /\.nobr-flag\s*\{\s*white-space:\s*nowrap/u);
  assert.match(css, /#guide-content code\.code--tight\s*\{\s*padding-inline-end:/u);
  assert.match(css, /\.prep-panel > p \+ p\s*\{\s*margin-block-start:/u);
});

await test('the long-example label keeps its number and noun together', async () => {
  const html = await renderGuide('2');
  assert.match(html, /Показать полностью · \d+ [а-я]+</u);
  const source = await readFile(
    'docs/pages/sdlc-development/guides/renderer/figures/examples.ts',
    'utf8',
  );
  assert.match(source, /· \$\{countOf\(lines\.length, '#(?:\\u00a0|\u00a0)/u);
});

await test('the contents link stays a full block row that can wrap its title', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-toc-link-');
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${origin}/ru/guides/s1-git.html`, { waitUntil: 'load' });
  const link = await page.evaluate(() => {
    const toc = document.getElementById('step-toc');
    if (!toc) throw new Error('the contents are missing');
    toc.showPopover();
    const first = toc.querySelector('a');
    if (!first) throw new Error('the first contents link is missing');
    const style = getComputedStyle(first);
    return { display: style.display, whiteSpace: style.whiteSpace };
  });
  assert.equal(link.display, 'block');
  assert.notEqual(link.whiteSpace, 'nowrap');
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
