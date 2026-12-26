import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  crumbItems,
  renderCrumbs,
} from '../../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import { STEPS_INTENT } from '../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { readPageSource } from '../build/pages/page-parts.ts';
import { openBuiltSitePage } from '../pages/browser-test-support.ts';
import { readAnalyticsDeck } from './phone/analytics-deck-source.ts';

// Layout review of the hub pages of the course: each defect was measured at 1440×900 before the
// fix; these checks keep the fixed state. Numbers are the defect ids of the review.
const ROOT = resolve(import.meta.dirname, '../../..');
const PAGES = 'docs/pages/sdlc-development';
const read = (file: string): Promise<string> =>
  file.endsWith('.html')
    ? readPageSource(resolve(ROOT, PAGES, file))
    : readFile(resolve(ROOT, PAGES, file), 'utf8');

/** Body of the first rule whose selector list equals `selector` exactly. */
const rule = (css: string, selector: string): string => {
  const escaped = selector.replaceAll(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const match = new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*\\{([^}]*)\\}`, 'u').exec(css);
  assert.ok(match, `no rule ${selector}`);
  const [, body = ''] = match;
  return body;
};

await test('the root crumb leads to the seven stages on the home page', () => {
  const stage = { label: 'Анализ требований', href: 'index.html' };
  const items = crumbItems({ home: { label: 'Карта PDLC', href: '../#sdlc' }, stage });
  const plain = renderCrumbs(items);
  assert.match(
    plain,
    /^<nav class="site-crumbs"[^>]*><ol><li><a href="\.\.\/#sdlc">Все этапы<\/a><\/li>/u,
  );
});

await test('a page of a stage names its own stage in the crumb line (#13)', () => {
  const home = { label: 'Карта PDLC', href: '../../' };
  const stage = { label: 'Намерение и план', href: 'intent.html' };
  assert.deepEqual(
    crumbItems({ home, stage, part: 'learning' }).map((item) => item.label),
    ['Все этапы', 'Намерение и план'],
  );
  assert.deepEqual(
    crumbItems({ home, stage, part: 'levels' }).map((item) => [item.label, item.href]),
    [
      ['Все этапы', home.href],
      ['Уровень зрелости: Намерение и план', undefined],
    ],
    'the switch above the heading is the only link to the learning page',
  );
  // A step of the intent course: home, the intent course page, the step (frame review of 9a144a71, #5).
  const step = STEPS_INTENT.find((item) => item.id === 'i1');
  assert.ok(step);
  assert.deepEqual(
    crumbItems({ home, stage, step }).map((item) => [item.label, item.href]),
    [
      ['Все этапы', home.href],
      ['Намерение и план', 'intent.html'],
      ['Шаг\u00a01\u00a0· Проблема и эффект', undefined],
    ],
  );
});

await test('SDD deck: subtitle, links, matrix columns, level cards and callouts (#29–#36)', () => {
  const html = readAnalyticsDeck();
  assert.match(html, /\.slide-title \+ \.lead \{ margin-top: var\(--space-4\); \}/u, '#29');
  assert.match(
    html,
    /\.slide > \.slide-links \+ \.slide-footer \{ margin-top: var\(--space-6\); \}/u,
    '#30',
  );
  assert.doesNotMatch(
    html,
    /\.process-layer--\d \{ margin-left:/u,
    '#31: rows stay under the column labels',
  );
  assert.match(
    html,
    /\.process-layer--4 > \.process-layer-label \{ padding-left:/u,
    '#31: the staircase is inside the layer cell',
  );
  assert.match(
    html,
    /\.level-card \{ display: flex; flex-direction: column;/u,
    '#32: links sit at the bottom',
  );
  assert.match(
    rule(html, '.guide-link'),
    /margin-top:\s*auto;/u,
    '#32: the bottom link absorbs free space',
  );
  for (const slide of [4, 5]) {
    const afterSlide = html.split(`id="slide-${slide}"`)[1] ?? '';
    const section = afterSlide.split(`id="slide-${slide + 1}"`)[0] ?? '';
    const cards = [...section.matchAll(/<article class="level-card[^"]*">([^]*?)<\/article>/gu)];
    assert.equal(cards.length, 3);
    for (const [, content = ''] of cards)
      assert.match(content, /<\/div>\s*<a class="guide-link"[^>]*>[^]*?<\/a>\s*$/u);
  }
  assert.match(html, /\.level-actions a \{ color: var\(--color-green\);/u, '#33');
  assert.match(html, /\.bottleneck-callout p \{[^}]*font-weight: 450;/u, '#34');
  assert.match(html, /\.local-flow \.stage-label \{\s*min-height: 2\.24em;/u, '#35');
  for (const label of ['.stage-label', '.card-copy']) {
    const row = rule(html, `body.is-presentation #slide-1 .local-flow ${label}`);
    assert.match(row, /display: block/u);
    assert.doesNotMatch(row, /align-items:\s*center/u);
  }
  assert.match(html, /\.slide-note \{[^}]*text-align: left;/u, '#36');
});

await test('harness page: the benchmark section keeps its plain list and the comparison keeps two entries', async () => {
  const page = await read('harness-levels.html');
  const compare = /<ul class="harness-compare">([^]*?)<\/ul>/u.exec(page)?.[1] ?? '';
  assert.equal(compare.match(/<li><p>[^]*?<\/p><\/li>/gu)?.length, 2);
  const benchmark = /<section id="benchmark"[^]*?<\/section>/u.exec(page)?.[0] ?? '';
  assert.equal(benchmark.match(/<li>/gu)?.length, 3);
});

await test('calculator: the empty result reads at body size and readiness markers are dots', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'layout-hubs-');
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${origin}/ru/examples/credit-calculator.html`, { waitUntil: 'load' });
  const initial = await page.evaluate(() => {
    const output = document.querySelector('#payment');
    const context = document.querySelector('#payment-context');
    const strip = document.querySelector('.result .formula-strip');
    const check = document.querySelector('.readiness-card .check');
    const dot = document.querySelector('.readiness-card .check li');
    const eyebrow = document.querySelector('.calculator-page main .eyebrow');
    const kicker = document.querySelector('.result-kicker');
    if (!output || !context || !strip || !check || !dot || !eyebrow || !kicker)
      throw new Error('the calculator review elements are missing');
    const outputStyle = getComputedStyle(output);
    const dotStyle = getComputedStyle(dot, '::before');
    return {
      output: output.textContent,
      state: output.getAttribute('data-state'),
      outputSize: parseFloat(outputStyle.fontSize),
      outputColor: outputStyle.color,
      bodySize: parseFloat(getComputedStyle(document.body).fontSize),
      context: context.textContent,
      contextSize: parseFloat(getComputedStyle(context).fontSize),
      strip: getComputedStyle(strip).display,
      checkStart: parseFloat(getComputedStyle(check).paddingInlineStart),
      eyebrow: getComputedStyle(eyebrow).textTransform,
      kicker: getComputedStyle(kicker).textTransform,
      dotWidth: parseFloat(dotStyle.width),
      dotHeight: parseFloat(dotStyle.height),
      dotBorder: parseFloat(dotStyle.borderTopWidth),
      dotRadius: parseFloat(dotStyle.borderTopLeftRadius),
      dotColor: dotStyle.backgroundColor,
    };
  });
  assert.equal(initial.output, '—');
  assert.equal(initial.state, 'empty');
  assert.equal(
    initial.outputSize,
    initial.bodySize,
    'the dash before calculation is body-size text',
  );
  assert.equal(initial.outputColor, 'rgb(98, 104, 98)');
  assert.match(initial.context, /Платёж появится после расчёта\./u);
  assert.equal(initial.contextSize, 18, 'the empty-result caption is lead text');
  assert.equal(initial.strip, 'none', 'the input summary waits for a calculation');
  assert.equal(initial.eyebrow, 'none');
  assert.equal(initial.kicker, 'none');
  assert.equal(initial.checkStart, 0, 'readiness markers start at the heading edge');
  assert.deepEqual([initial.dotWidth, initial.dotHeight], [6, 6]);
  assert.equal(initial.dotBorder, 0, 'the readiness marker is not an empty checkbox');
  assert.ok(initial.dotRadius >= initial.dotWidth, 'the marker is a dot');
  assert.equal(initial.dotColor, 'rgb(33, 102, 80)');

  await page.click('#calculator button[type="submit"]');
  await page.waitForFunction(
    () => document.querySelector('#payment')?.getAttribute('data-state') !== 'empty',
  );
  const calculated = await page.evaluate(() => {
    const output = document.querySelector('#payment');
    const strip = document.querySelector('.result .formula-strip');
    if (!output || !strip) throw new Error('the calculated result is missing');
    return {
      outputSize: parseFloat(getComputedStyle(output).fontSize),
      strip: getComputedStyle(strip).display,
    };
  });
  assert.ok(calculated.outputSize > initial.bodySize, 'a calculated payment is result-size text');
  assert.equal(calculated.strip, 'grid');
});
