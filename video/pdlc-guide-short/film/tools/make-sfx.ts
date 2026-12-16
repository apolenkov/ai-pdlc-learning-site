#!/usr/bin/env node
// Sound event plan → sfx.json (format sfx-plan.ts: an explicit events list).
// Time = scene start (scenes.json) + point in the voiceover (alignment), the same numbers as in work/scenes/NN.js (tools/make-scenes.ts).
// Effects (video/_shared/sfx): swipe for chapter change; pop for chapter title and role badge; click for sketch drawing; subdrop for the tail.
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scenes: { n: number; duration: number }[] = JSON.parse(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const al = scenes.map((s) =>
  JSON.parse<{
    characters: string[];
    character_start_times_seconds: number[];
    character_end_times_seconds: number[];
  }>(
    readFileSync(`${root}/assets/vo/scene-${String(s.n).padStart(2, '0')}.alignment.json`, 'utf8'),
  ),
);
const starts = scenes.reduce((a, s) => (a.push(a.at(-1)! + s.duration), a), [0]);
const T = (n: number, phrase: string) => {
  const a = al[n - 1]!,
    text = a.characters.join('');
  const i = text.toLowerCase().replace(/ё/g, 'е').indexOf(phrase.toLowerCase().replace(/ё/g, 'е'));
  if (i < 0) throw new Error(`сцена ${n}: нет «${phrase}»`);
  return a.character_start_times_seconds[i]!;
};
const TAGS = [
  ['Человек', 'Агент'],
  ['Решает'],
  ['одобряет'],
  ['утверждает'],
  ['принимает'],
  ['Решает'],
  ['допускает'],
  ['Решает'],
  ['решение'],
];
type Sound = { kind: string; t: number; pan: number; note: string };
const ev: Sound[] = [];
const e = (n: number, t: number, kind: string, pan: number, note: string) =>
  ev.push({ kind, t: Number((starts[n - 1]! + t).toFixed(3)), pan, note: `${n}: ${note}` });
scenes.forEach((s, i) => {
  const n = s.n;
  if (n > 1) e(n, 0.02, 'swipe', 0, 'смена главы');
  e(n, n === 1 ? 0.7 : 0.1, 'pop', -0.4, 'заголовок главы');
  e(n, (n === 1 ? 1.0 : 0.3) + 0.3, 'click', 0.3, 'скетч начинает рисоваться');
  TAGS[i]!.forEach((ph) => e(n, T(n, ph) - 0.1, 'pop', 0.4, `плашка «${ph}»`));
});
e(scenes.length, scenes.at(-1)!.duration - 1.2, 'subdrop', 0, 'хвост');
ev.sort((a, b) => a.t - b.t);
writeFileSync(`${root}/sfx.json`, JSON.stringify({ events: ev }, null, 1) + '\n');
console.log(`sfx.json: ${ev.length} событий`);
