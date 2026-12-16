#!/usr/bin/env node
// Lays out the block voiceovers (assets/vo/block-N.*) across scenes and rebuilds scenes.json.
//   node tools/build-vo.ts
// Blocks: 0–4 (step 2 "Boundaries and questions"). Block N → assets/vo/scene-N.mp3, scene-N.alignment.json and scene-0N.alignment.js.
// Scene duration = audio + tail (TAIL); scenes 1–4 use TAIL_PART.
// TODO after course registration: take the names from course-names.json (the course is not registered yet,
// the file belongs to W4 — the names live in this film's scenes.json/meta.json).
declare const JSON: {
  parse<T = unknown>(input: string): T;
  stringify: typeof globalThis.JSON.stringify;
};
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TITLE = 2; // part bumper over the scene's first phrase (overlay)
export const TAIL: Record<string, number> = { 0: 1.5, 1: 1.9, 4: 3 }; // tail after speech, s; scene 1 — 1.9 (the new line is longer); the other scenes 1–4 use TAIL_PART
export const TAIL_PART = 2;
const HEADER = { mode: 'parts', total: 3 };
const old = JSON.parse<(typeof meta)[string][]>(readFileSync(`${root}/scenes.json`, 'utf8')).filter(
  (s) => s.kind !== 'title',
);
const meta: Record<
  string,
  { n: string | number; chapter: string; step: number | null; title: string; kind?: string }
> = Object.fromEntries(old.map((s) => [s.n, s]));
const CH: Record<number, string> = {
  0: 'Спорная зона',
  1: 'Кто затронут и что не меняем',
  2: 'Открытые вопросы с адресатом и источником',
  3: 'Шапка и две проверки',
  4: 'Документ шагов 1–2 готов',
};
for (const n of [0, 1, 2, 3, 4])
  meta[n] ??= { n, chapter: CH[n]!, step: n >= 1 && n <= 4 ? n : null, title: CH[n]! };

const out = [];
mkdirSync(`${root}/assets/vo`, { recursive: true });
for (const n of [0, 1, 2, 3, 4]) {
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
  if (n >= 1 && n <= 4)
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
  `scenes.json: ${out.length} записей, ${out.reduce((a, s) => a + s.duration, 0).toFixed(1)} с`,
);
