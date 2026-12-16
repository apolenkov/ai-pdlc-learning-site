#!/usr/bin/env node
// Normalizes the derived block voiceover (assets/vo/block-N.*) and rebuilds scenes.json.
//   node tools/build-vo.ts
// Blocks: 0m (greeting), 0 (hook), 1–5 (parts), 6 (finale). v4 sources are not changed.
// Scene duration = normalized audio + tail (TAIL); part bumpers — TITLE seconds on the quiet tail of the previous scene.
declare const JSON: {
  parse<T = unknown>(input: string): T;
  stringify: typeof globalThis.JSON.stringify;
};
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from './vo-normalize.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TITLE = 2; // part bumper on the quiet tail of the previous scene
// In scene 2 the step 1 card stays readable before the two-second bumper of the next part.
export const TAIL: Record<string, number> = { '0m': 1.5, 0: TITLE, 2: 3.5, 5: 1.5, 6: 5 }; // tail after speech, s; for parts TAIL_PART
export const TAIL_PART = 2;
const HEADER = { mode: 'parts', total: 5 };
const meta: Record<
  string,
  { n: string | number; chapter: string; step: number | null; title: string; kind?: string }
> = {};
const CH: Record<number, string> = {
  1: 'Что на карте',
  2: 'С чего начать',
  3: 'Как выбрать маршрут',
  4: 'Как вернуться',
  5: 'Свой темп',
  6: 'Что дальше',
};
for (const n of [1, 2, 3, 4, 5, 6])
  meta[n] = { n, chapter: CH[n]!, step: n <= 5 ? n : null, title: CH[n]! };
meta[0] = { n: 0, chapter: 'Вступление', step: null, title: 'Карта курса' };
meta['0m'] = { n: '0m', chapter: 'Вступление', step: null, title: 'Приветствие' };

const out = [];
mkdirSync(`${root}/assets/vo`, { recursive: true });
for (const n of ['0m', 0, 1, 2, 3, 4, 5, 6]) {
  const source: Parameters<typeof normalize>[1] = JSON.parse(
    readFileSync(`${root}/assets/vo/block-${n}.alignment.json`, 'utf8'),
  );
  const { align } = normalize(
    `${root}/assets/vo/block-${n}.mp3`,
    source,
    `${root}/assets/vo/scene-${n}.mp3`,
  );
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
  if (n >= (1 as string | number) && n <= (5 as string | number))
    out.push({
      id: `t${n}`,
      kind: 'title',
      of: n,
      overlay: true,
      tail: true,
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
