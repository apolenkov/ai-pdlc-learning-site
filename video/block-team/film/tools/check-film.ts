#!/usr/bin/env node
// Checks of the finished film without listening and without a scatter of frames.
//   node tools/check-film.ts [renders/block-team.mp4]
// Prints: duration, loudness (ebur128), silences longer than 0.6 s (scene tails), speech-vs-text check (whisper by words)
// and writes renders/check/title-sheet.png (part title card frames and the crossfade) and renders/check/edges.png (first/last frames).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { blockOrder, parseBlocks } from './voice.ts';

interface FilmScene {
  duration: number;
  overlay?: boolean;
  kind?: string;
}
declare const JSON: { parse(text: string): FilmScene[]; stringify: JSON['stringify'] };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(process.argv[2] ?? `${root}/renders/block-team.mp4`);
const out = `${root}/renders/check`;
mkdirSync(out, { recursive: true });
const manifest: FilmScene[] = JSON.parse(readFileSync(`${root}/scenes.json`, 'utf8'));
const ff = (...a: string[]) =>
  spawnSync('ffmpeg', ['-v', 'info', ...a], { encoding: 'utf8' }).stderr;

const total = Number(
  execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
    { encoding: 'utf8' },
  ),
);
console.log(
  `длительность ${total.toFixed(2)} с (${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')})`,
);

const loud = ff('-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-');
console.log(
  `громкость: ${/I:\s+(-?[\d.]+) LUFS/g.exec(loud.slice(loud.lastIndexOf('Summary')))?.[1] ?? '?'} LUFS, пик ${/Peak:\s+(-?[\d.]+) dBFS/.exec(loud.slice(loud.lastIndexOf('Summary')))?.[1] ?? '?'} dBFS`,
);

const sil = ff('-i', file, '-af', 'silencedetect=noise=-50dB:d=0.6', '-f', 'null', '-');
const starts = [...sil.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
const ends = [...sil.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m) => [
  Number(m[1]),
  Number(m[2]),
]);
console.log(
  `тишины ≥0,6 с (${starts.length}): ${starts.map((s, i) => `${s.toFixed(1)}+${(ends[i]?.[1] ?? total - s).toFixed(1)}`).join(', ')}`,
);

const wav = `${out}/film.wav`;
ff('-y', '-i', file, '-ar', '16000', '-ac', '1', wav);
const asr = spawnSync(
  'whisper-cli',
  [
    '-m',
    `${homedir()}/.cache/whisper/ggml-large-v3-turbo.bin`,
    '-l',
    'ru',
    '-f',
    wav,
    '-nt',
    '-np',
    '-bs',
    '5',
  ],
  { encoding: 'utf8' },
).stdout;
const words = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .match(/[а-я0-9]+/g) ?? [];
const blocks = parseBlocks(readFileSync(`${root}/../storyboard.md`, 'utf8'));
const ref = words(
  blockOrder(Object.keys(blocks))
    .map((k) => blocks[k])
    .join(' '),
);
const got = words(asr);
// Word LCS (rolling two-row DP: texts ~700 words, the length only depends on the previous row)
const matched =
  ref.reduce(
    (prev, word) => {
      const row = new Uint16Array(got.length + 1);
      for (let j = 1; j <= got.length; j += 1)
        row[j] =
          word === got[j - 1] ? (prev[j - 1] ?? 0) + 1 : Math.max(prev[j] ?? 0, row[j - 1] ?? 0);
      return row;
    },
    new Uint16Array(got.length + 1),
  )[got.length] ?? 0;
console.log(
  `речь против текста: совпало слов ${matched} из ${ref.length} (распознано ${got.length}); цифры вместо слов и усечённые хвосты — известные расхождения whisper`,
);

// Frames: part title cards (0.5 s and 1.85 s after the part start) and the film edges.
const starts0 = manifest.reduce<{ at: number; starts: number[] }>(
  (acc, s) =>
    s.overlay
      ? { at: acc.at, starts: [...acc.starts, acc.at] }
      : { at: acc.at + s.duration, starts: acc.starts },
  { at: 0, starts: [] },
).starts;
const frames = starts0.flatMap((t) => [t + 0.5, t + 1.85]);
const tile = (name: string, times: number[], cols: number) => {
  const args = times.flatMap((t) => ['-ss', t.toFixed(2), '-i', file]);
  const sel = times.map((_, i) => `[${i}:v]scale=480:-1[f${i}]`).join(';');
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    ...args,
    '-filter_complex',
    `${sel};${times.map((_, i) => `[f${i}]`).join('')}xstack=inputs=${times.length}:layout=${times.map((_, i) => `${(i % cols) * 480}_${Math.floor(i / cols) * 270}`).join('|')}[v]`,
    '-map',
    '[v]',
    '-frames:v',
    '1',
    `${out}/${name}`,
  ]);
};
tile('title-sheet.png', frames, 4);
tile('edges.png', [0.1, 0.3, 1, total - 2.2, total - 1, total - 0.1], 3);
console.log(
  `кадры: ${out}/title-sheet.png (${starts0.length} заставок × 2 кадра), ${out}/edges.png`,
);
