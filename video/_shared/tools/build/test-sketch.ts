#!/usr/bin/env node
// Self-check of sketches: node tools/test-sketch.ts
// Every SVG: viewBox 640x480, no <text>, ≥6 paths with pathLength="1" and class="s", colors only from kit/tokens.css,
// at most one accent color; kit/sketches.js matches the SVG.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { sketchesJs } from './build-sketches.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = readFileSync(`${root}/kit/tokens.css`, 'utf8');
const palette = new Set([...tokens.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase()));
const accents = new Set(
  ['accent', 'accent-soft', 'ok', 'info'].map((k) => {
    const found = new RegExp(`--k-${k}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens)?.[1];
    if (found === undefined) throw new Error(`в kit/tokens.css нет цвета --k-${k}`);
    return found.toLowerCase();
  }),
);
const expected = ['ch-computer', 'ch-gitlab', 'intro-idea', 'merge', 'team-done', 'thinking'];

const files = readdirSync(`${root}/assets/sketches`)
  .filter((f) => f.endsWith('.svg'))
  .sort();
assert.deepEqual(
  files.map((f) => f.slice(0, -4)),
  expected,
  'набор скетчей',
);
for (const f of files) {
  const svg = readFileSync(`${root}/assets/sketches/${f}`, 'utf8');
  const bad = (m: string) => assert.fail(`${f}: ${m}`);
  if (!svg.includes('viewBox="0 0 640 480"')) bad('viewBox не 0 0 640 480');
  if (/<(text|tspan|style|script|image|foreignObject)\b/i.test(svg))
    bad('запрещённый тег (text/style/script/image/foreignObject)');
  const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]);
  if (paths.length < 6) bad(`path меньше 6 (${paths.length})`);
  paths.forEach((p, i) => {
    if (!/\bclass="s"/.test(p) || !/\bpathLength="1"/.test(p))
      bad(`path #${i + 1} без class="s" pathLength="1"`);
  });
  const used = new Set<string>();
  for (const m of svg.matchAll(/\b(stroke|fill)=("|')([^"']*)\2/g)) {
    const v = m[3];
    if (v !== undefined && v !== 'none') {
      if (!palette.has(v.toLowerCase())) bad(`цвет ${v} не из kit/tokens.css`);
      used.add(v.toLowerCase());
    }
  }
  if (!paths.every((p) => /\bstroke="#/.test(p))) bad('у path нет явного stroke');
  const acc = [...used].filter((c) => accents.has(c));
  if (acc.length > 1) bad(`акцентов больше одного: ${acc.join(',')}`);
  console.log(`ok ${f}: ${paths.length} path, акцент ${acc[0] ?? '-'}`);
}
assert.equal(
  readFileSync(`${root}/kit/sketches.js`, 'utf8'),
  sketchesJs(),
  'kit/sketches.js устарел: node tools/build-sketches.ts',
);
console.log('ok: kit/sketches.js актуален');
