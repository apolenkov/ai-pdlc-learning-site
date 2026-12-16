#!/usr/bin/env node
// Intro pause of the first chapter: speech in the voiceover starts at 0 s, so LEAD seconds of silence are added to scene-01 (audio and alignment).
// node tools/lead.ts (after vo-normalize: scene-01.mp3/.alignment.json are taken fresh from block-1, re-running is safe)
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LEAD = 0.4,
  A = `${root}/assets/vo`,
  shared = `${root}/../../_shared/tools`;
execFileSync(
  'node',
  [
    `${shared}/vo-normalize.ts`,
    `${root}/assets/vo/block-1.mp3`,
    `${root}/assets/vo/block-1.alignment.json`,
    `${A}/scene-01.tmp.mp3`,
    `${A}/scene-01.alignment.json`,
  ],
  { stdio: 'inherit' },
);
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  `${A}/scene-01.tmp.mp3`,
  '-af',
  `adelay=${Math.round(LEAD * 1000)}`,
  '-ar',
  '44100',
  '-ac',
  '1',
  '-c:a',
  'libmp3lame',
  '-b:a',
  '192k',
  `${A}/scene-01.mp3`,
]);
const a: {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
} = JSON.parse(readFileSync(`${A}/scene-01.alignment.json`, 'utf8'));
const sh = (xs: number[]) => xs.map((x) => Math.round((x + LEAD) * 1e4) / 1e4);
a.character_start_times_seconds = sh(a.character_start_times_seconds);
a.character_end_times_seconds = sh(a.character_end_times_seconds);
writeFileSync(`${A}/scene-01.alignment.json`, JSON.stringify(a));
execFileSync('node', [`${shared}/json2js.ts`, 'align', `${A}/scene-01.alignment.json`, '01'], {
  stdio: 'inherit',
});
execFileSync('rm', ['-f', `${A}/scene-01.tmp.mp3`]);
