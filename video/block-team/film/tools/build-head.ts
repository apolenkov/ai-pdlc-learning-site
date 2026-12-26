#!/usr/bin/env node
// Voice intro of 0.1 s (3 frames) declared before the render for the first line.
// The position validator (position-check) requires lag strictly inside (0, N-L), so line 0m starts
// at 0.1 s from the root; the picture and scene durations do not change. Run after build-index.ts:
//   node tools/build-index.ts && node tools/build-head.ts
interface SceneHead {
  audio?: string;
  overlay?: boolean;
  audioHead: number;
  id?: string;
  n: number | string;
}
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse(text: string): SceneHead[];
};
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scenes: SceneHead[] = JSON.parse(readFileSync(`${root}/scenes.json`, 'utf8'));
const first = scenes.find((s) => s.audio && !s.overlay);
assert(
  first && Number.isFinite(first.audioHead) && first.audioHead > 0,
  'scenes.json: у первой озвученной сцены нет audioHead',
);
const file = `${root}/index.html`;
const html = readFileSync(file, 'utf8');
const voId = first.id ? first.id : String(first.n).padStart(2, '0');
const re = new RegExp(`(<audio id="vo-${voId}"[^>]*? data-start=")0(")`);
assert(
  re.test(html),
  'index.html: не найден тег audio первой сцены со start=0 (build-index.ts уже запускался?)',
);
writeFileSync(file, html.replace(re, `$1${first.audioHead}$2`));
console.log(`index.html: реплика ${first.n} начинается на ${first.audioHead} с`);
