#!/usr/bin/env node
// Lays out the block voiceovers (assets/vo/block-N.*) across scenes and rebuilds scenes.json.
//   node tools/build-vo.ts
// Blocks: 0m (map), 0 (hook), 1–7 (parts; 7 — final). Block N → assets/vo/scene-N.mp3, scene-N.alignment.json and scene-NN.alignment.js (scene id NN).
// Scene duration = audio + tail (TAIL); part title cards — an overlay of TITLE seconds on the scene start (overlay).
type Scene = {
  n?: number | string;
  id?: string;
  kind?: string;
  overlay?: boolean;
  tail?: boolean;
  planned?: boolean;
  duration: number;
  audio?: string | null;
  audioDuration?: number;
  chapter?: string;
  title?: string;
  step?: string | number | null;
  of?: string | number;
  header?: { mode: string; total: number };
};
declare const JSON: {
  parse<T = unknown>(input: string): T;
  stringify: typeof globalThis.JSON.stringify;
};
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TAIL: Record<string, number> = { '0m': 1.5, 0: 1.5, 7: 4.8 }; // tail after speech, s; others use TAIL_PART
export const TAIL_PART = 1.5;
const HEADER = { mode: 'parts', total: 7 };
const meta: Record<
  string,
  { n: string | number; chapter: string; step: number | null; title: string; kind?: string }
> = {};
const CH: Record<number, string> = {
  1: 'Что такое фабрика',
  2: 'Откуда берётся работа',
  3: 'Ночь: работают агенты',
  4: 'Утро: решают люди',
  5: 'Петля самоулучшения',
  6: 'Честно о нагрузке',
  7: 'Люди остаются',
};
for (const n of [1, 2, 3, 4, 5, 6, 7]) meta[n] = { n, chapter: CH[n]!, step: n, title: CH[n]! };
meta[0] = { n: 0, chapter: 'Зачем это нужно', step: null, title: 'Крючок' };
meta['0m'] = { ...meta[0], n: '0m', title: 'Карта маршрута' }; // course map before the intro: same chapter as the intro

const out: Scene[] = [];
mkdirSync(`${root}/assets/vo`, { recursive: true });
for (const n of ['0m', 0, ...Array.from({ length: 7 }, (_, i) => i + 1)]) {
  const align: { characters: string[]; character_end_times_seconds: number[] } = JSON.parse(
    readFileSync(`${root}/assets/vo/block-${n}.alignment.json`, 'utf8'),
  );
  copyFileSync(`${root}/assets/vo/block-${n}.mp3`, `${root}/assets/vo/scene-${n}.mp3`);
  writeFileSync(`${root}/assets/vo/scene-${n}.alignment.json`, JSON.stringify(align));
  execFileSync(
    'node',
    [
      `${root}/tools/json2js.ts`,
      'align',
      `${root}/assets/vo/scene-${n}.alignment.json`,
      String(n).padStart(2, '0'),
    ],
    { stdio: 'inherit' },
  );
  const audioDuration = Number(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'csv=p=0',
        `${root}/assets/vo/scene-${n}.mp3`,
      ],
      { encoding: 'utf8' },
    ).trim(),
  );
  const m = meta[n]!;
  const duration =
    Math.ceil(
      (Math.max(audioDuration, align.character_end_times_seconds.at(-1)!) +
        (TAIL[n] ?? TAIL_PART)) *
        10,
    ) / 10;
  out.push({
    n,
    duration,
    chapter: m.chapter,
    step: m.step,
    title: m.title,
    audio: `assets/vo/scene-${n}.mp3`,
    header: HEADER,
    audioDuration: Number(audioDuration.toFixed(2)),
  });
}
writeFileSync(`${root}/scenes.json`, JSON.stringify(out, null, 2) + '\n');
console.log(
  `scenes.json: ${out.length} записей, ${out
    .filter((s) => !s.overlay)
    .reduce((a, s) => a + s.duration, 0)
    .toFixed(1)} с`,
);
