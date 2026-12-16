#!/usr/bin/env node
// Lays out the block voiceovers (assets/vo/block-N.*) across scenes and rebuilds scenes.json.
//   node tools/build-vo.ts
// Blocks: 0, 0b (how the process changes), 1–9 (9 is the finale). Block N → assets/vo/scene-N.mp3, scene-N.alignment.json and scene-NN.alignment.js (scene id NN).
// Scene duration = audio + tail (TAIL); part title cards — an overlay of TITLE seconds on the scene start (overlay).
declare const JSON: {
  parse<T = unknown>(input: string): T;
  stringify: typeof globalThis.JSON.stringify;
};
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TITLE = 2; // part title card over the first phrase
export const TAIL: Record<string, number> = { '0m': 1.5, 0: 1.5, '0b': 1.5, 9: 3 }; // tail after speech, s; for parts TAIL_PART
export const TAIL_PART = 2;
const HEADER = { mode: 'parts', total: 8 };
const old = JSON.parse<(typeof meta)[string][]>(readFileSync(`${root}/scenes.json`, 'utf8')).filter(
  (s) => s.kind !== 'title',
);
const meta: Record<
  string,
  { n: string | number; chapter: string; step: number | null; title: string; kind?: string }
> = Object.fromEntries(old.map((s) => [s.n, s]));
const CH: Record<number, string> = {
  1: 'Карта метарепозитория',
  2: 'Форк и выданная ветка',
  3: 'Подготовка и своя ветка',
  4: 'Задача в Джире',
  5: 'Вопросы модели',
  6: 'Изменение',
  7: 'Проверка и одобрение',
  8: 'Сохранить и передать',
  9: 'Что дальше',
};
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9])
  meta[n] ??= { n, chapter: CH[n]!, step: n <= 8 ? n : null, title: CH[n]! };
meta[0] ??= { n: 0, chapter: 'Зачем это нужно', step: null, title: 'Зачем это нужно' };
meta['0b'] ??= {
  n: '0b',
  chapter: 'Как меняется процесс',
  step: null,
  title: 'Как меняется процесс',
};
meta['0m'] = { ...meta[0], n: '0m', title: 'Карта маршрута' }; // course map before the intro: same chapter as the intro

const out = [];
mkdirSync(`${root}/assets/vo`, { recursive: true });
for (const n of ['0m', 0, '0b', ...Array.from({ length: 9 }, (_, i) => i + 1)]) {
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
  if (n >= (1 as string | number) && n <= (8 as string | number))
    out.push({
      id: `t${n}`,
      kind: 'title',
      of: n,
      overlay: true,
      duration: TITLE,
      chapter: m.chapter,
      step: n,
      title: m.title,
      audio: null,
      header: HEADER,
    });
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
