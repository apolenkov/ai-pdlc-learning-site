import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

import {
  buttonState,
  parseStyleRules,
  resolveStyleProperty,
  type ButtonStateName,
} from '../../lib/css-test-support.ts';
import { planLearningSite } from '../build/build-learning-pages.ts';

type Sheet = Readonly<{ name: string; css: string }>;

/** Top-level statements of a stylesheet: the text up to `;` or the head of a block. */
function topLevel(css: string): string[] {
  const text = css.replaceAll(/\/\*[^]*?\*\//gu, '').replaceAll(/"[^"\n]*"|'[^'\n]*'/gu, '""');
  const found: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (depth === 0 && (char === '{' || char === ';')) found.push(text.slice(start, index).trim());
    if (char === '{') depth += 1;
    if (char === '}') depth -= 1;
    if (depth === 0 && (char === '}' || char === ';')) start = index + 1;
    assert.ok(depth >= 0, 'a block closes once');
  }
  assert.equal(depth, 0, 'every block is closed');
  if (text.slice(start).trim()) found.push(text.slice(start).trim());
  return found;
}

// The player step copies this sheet next to the films, so the page plan does not list it.
const PLAYER = 'guides/assets/video/guide-video.css';
const PAGES = resolve(import.meta.dirname, '../../../docs/pages/sdlc-development');

async function readPublishedSheets(): Promise<Sheet[]> {
  const sheets: Sheet[] = [{ name: PLAYER, css: await readFile(resolve(PAGES, PLAYER), 'utf8') }];
  for (const entry of await planLearningSite()) {
    if (!/\.(?:css|html)$/u.test(entry.path)) continue;
    const content = 'content' in entry ? entry.content : await readFile(entry.from, 'utf8');
    if (entry.path.endsWith('.css')) sheets.push({ name: entry.path, css: content });
    else
      for (const [, css] of content.matchAll(/<style\b[^>]*>([^]*?)<\/style>/gu))
        sheets.push({ name: `${entry.path} <style>`, css: css! });
  }
  return sheets;
}

let publishedPromise: Promise<Sheet[]> | undefined;
const publishedSheets = (): Promise<Sheet[]> => {
  publishedPromise ??= readPublishedSheets();
  return publishedPromise;
};

const ORDER = /^@layer\s+([^{]+)$/u;
const BLOCK = /^@layer\s+([\w.-]+)$/u;

const layerOrderOf = (sheets: readonly Sheet[]): string[] => {
  const tokens = sheets.find(({ name }) => name === 'tokens-base.css');
  assert.ok(tokens, 'missing tokens-base.css');
  const order = ORDER.exec(topLevel(tokens.css)[0] ?? '')?.[1]?.split(/\s*,\s*/u) ?? [];
  assert.ok(order.length > 1, 'tokens-base.css starts with the layer order');
  assert.equal(new Set(order).size, order.length, 'a layer is listed once');
  return order;
};

await test('the cascade order is one list and every published rule sits in a layer of it', async () => {
  const sheets = await publishedSheets();
  // Sheets that do not come from the folder of the pages.
  for (const name of ['language-switch.css', 'he/hebrew.css'])
    assert.ok(
      sheets.some((sheet) => sheet.name === name),
      `${name} is checked`,
    );
  const order = layerOrderOf(sheets);

  const used = new Set<string>();
  for (const { name, css } of sheets) {
    const statements = topLevel(css).slice(name.endsWith('tokens-base.css') ? 1 : 0);
    for (const statement of statements) {
      if (statement.startsWith('@import')) continue;
      const layer = BLOCK.exec(statement)?.[1];
      assert.ok(layer, `${name}: rule outside a layer: ${statement.slice(0, 80)}`);
      assert.ok(order.includes(layer), `${name}: layer ${layer} is not in the order`);
      used.add(layer);
    }
  }
  assert.deepEqual([...used].sort(), [...order].sort(), 'every listed layer is in use');
});

const LINK_RULE_SHEETS = [
  'guides/guide.css',
  'landing.css',
  'guides/learning-enhancements/01-step-shell-and-platforms.css',
] as const;
const BUTTON_KINDS = ['primary', 'secondary', 'link'] as const;
const BUTTON_STATES: readonly ButtonStateName[] = ['rest', 'hover', 'active', 'focus', 'disabled'];

await test('button colours win over link rules from guide, landing and lesson sheets in every state', async () => {
  const sheets = await publishedSheets();
  const order = layerOrderOf(sheets);
  const allRules = [];
  const buttonRules = [];
  let nextOrder = 0;
  for (const name of ['buttons.css', ...LINK_RULE_SHEETS]) {
    const sheet = sheets.find((item) => item.name === name);
    assert.ok(sheet, `missing ${name}`);
    const parsed = parseStyleRules(sheet.css, { startOrder: nextOrder });
    allRules.push(...parsed);
    if (name === 'buttons.css') buttonRules.push(...parsed);
    const last = parsed.at(-1);
    if (last) nextOrder = last.order + 1;
  }
  assert.ok(
    allRules.some(
      (item) =>
        item.layer !== 'buttons' &&
        item.declarations.has('color') &&
        /(^|[\s,])a(?=[:.#[\s,]|$)/u.test(item.selector),
    ),
    'the link rules of the other sheets are part of the cascade',
  );
  for (const kind of BUTTON_KINDS)
    for (const poster of [false, true])
      for (const state of BUTTON_STATES) {
        const element = buttonState(kind, poster, state);
        const label = `${kind}${poster ? ' poster' : ''} ${state}`;
        const expected = resolveStyleProperty(buttonRules, element, 'color', order);
        assert.ok(expected, `${label}: buttons.css sets a colour`);
        const actual = resolveStyleProperty(allRules, element, 'color', order);
        assert.ok(actual, `${label}: a colour rule matches`);
        assert.equal(actual.layer, 'buttons', `${label}: ${actual.layer} wins over buttons`);
        assert.equal(actual.declarations.get('color'), expected.declarations.get('color'), label);
      }
});
