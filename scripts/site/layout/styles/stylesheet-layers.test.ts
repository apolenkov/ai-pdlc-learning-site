import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { planLearningSite } from '../../build/build-learning-pages.ts';

type Sheet = Readonly<{ name: string; css: string }>;

/** How one character changes the brace depth: +1 opens, -1 closes, anything else keeps it. */
const DEPTH_STEP: Readonly<Record<string, number>> = { '{': 1, '}': -1 };

interface TopScan {
  readonly depth: number;
  readonly start: number;
  readonly found: string[];
}

/** One character of the scan: cut a statement at depth 0, follow the braces, reset after a block end. */
const stepTop = (text: string, state: TopScan, index: number): TopScan => {
  const char = text[index] ?? '';
  const found =
    state.depth === 0 && (char === '{' || char === ';')
      ? [...state.found, text.slice(state.start, index).trim()]
      : state.found;
  const depth = state.depth + (DEPTH_STEP[char] ?? 0);
  assert.ok(depth >= 0, 'a block closes once');
  const start = depth === 0 && (char === '}' || char === ';') ? index + 1 : state.start;
  return { depth, start, found };
};

/** Top-level statements of a stylesheet: the text up to `;` or the head of a block. */
function topLevel(css: string): string[] {
  const text = css.replaceAll(/\/\*[^]*?\*\//gu, '').replaceAll(/"[^"\n]*"|'[^'\n]*'/gu, '""');
  let state: TopScan = { depth: 0, start: 0, found: [] };
  for (let index = 0; index < text.length; index += 1) state = stepTop(text, state, index);
  assert.equal(state.depth, 0, 'every block is closed');
  const tail = text.slice(state.start).trim();
  return tail ? [...state.found, tail] : state.found;
}

// The player step copies this sheet next to the films, so the page plan does not list it.
const PLAYER = 'guides/assets/video/guide-video.css';
const PAGES = resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development');

type PlannedEntry = Awaited<ReturnType<typeof planLearningSite>>[number];

/** Stylesheets the plan entry publishes: a css file itself, or every `<style>` block of a page. */
const publishedOf = async (entry: PlannedEntry): Promise<Sheet[]> => {
  if (!/\.(?:css|html)$/u.test(entry.path)) return [];
  const content = 'content' in entry ? entry.content : await readFile(entry.from, 'utf8');
  if (entry.path.endsWith('.css')) return [{ name: entry.path, css: content }];
  // The regular expression makes the group match, so the default stays out of reach.
  return [...content.matchAll(/<style\b[^>]*>([^]*?)<\/style>/gu)].map(([, css = '']) => ({
    name: `${entry.path} <style>`,
    css,
  }));
};

async function publishedSheets(): Promise<Sheet[]> {
  const published = (await planLearningSite()).map(publishedOf);
  const sheets = await Promise.all(published);
  return [{ name: PLAYER, css: await readFile(resolve(PAGES, PLAYER), 'utf8') }, ...sheets.flat()];
}

const ORDER = /^@layer\s+([^{]+)$/u;
const BLOCK = /^@layer\s+([\w.-]+)$/u;

/** Layers of one sheet: every top-level rule except `@import` must sit in a layer of the order. */
const collectLayers = (sheet: Sheet, order: readonly string[], used: Set<string>): void => {
  const skip = sheet.name.endsWith('tokens-base.css') ? 1 : 0;
  const statements = topLevel(sheet.css)
    .slice(skip)
    .filter((statement) => !statement.startsWith('@import'));
  for (const statement of statements) {
    const layer = BLOCK.exec(statement)?.[1];
    assert.ok(layer, `${sheet.name}: rule outside a layer: ${statement.slice(0, 80)}`);
    assert.ok(order.includes(layer), `${sheet.name}: layer ${layer} is not in the order`);
    used.add(layer);
  }
};

await test('the cascade order is one list and every published rule sits in a layer of it', async () => {
  const sheets = await publishedSheets();
  // Sheets that do not come from the folder of the pages.
  for (const name of ['language-switch.css', 'he/hebrew.css'])
    assert.ok(
      sheets.some((sheet) => sheet.name === name),
      `${name} is checked`,
    );
  const tokens = sheets.find(({ name }) => name === 'tokens-base.css');
  assert.ok(tokens, 'missing tokens-base.css');
  const order = ORDER.exec(topLevel(tokens.css)[0] ?? '')?.[1]?.split(/\s*,\s*/u) ?? [];
  assert.ok(order.length > 1, 'tokens-base.css starts with the layer order');
  assert.equal(new Set(order).size, order.length, 'a layer is listed once');

  const used = new Set<string>();
  for (const sheet of sheets) collectLayers(sheet, order, used);
  assert.deepEqual([...used].sort(), [...order].sort(), 'every listed layer is in use');
});
