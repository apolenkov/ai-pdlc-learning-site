#!/usr/bin/env node
// Scene duration from scenes.json → compositions/scene-NN.html (the root's data-duration and the DUR constant).
// After `node tools/build-vo.ts`: a voiceover of new length changes duration, but the scene keeps its own number.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

declare const JSON: { parse(text: string): Scene[]; stringify: JSON['stringify'] };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fid = (s: Scene): string => {
  if (s.id !== undefined && s.id !== '') return s.id;
  return /^\d+$/.test(String(s.n)) ? String(s.n).padStart(2, '0') : String(s.n);
};
/** The scene, or undefined when the film has no such file. */
const readScene = (file: string): string | undefined => {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
};
const syncOne = (s: Scene): void => {
  if (s.kind === 'title') return;
  const file = `${root}/compositions/scene-${fid(s)}.html`;
  const src = readScene(file);
  if (src === undefined) return;
  const next = src
    .replace(
      /(data-composition-id="scene-[^"]+"[^>]*data-duration=")[\d.]+(")/,
      `$1${s.duration}$2`,
    )
    .replace(/\bDUR = [\d.]+/, `DUR = ${s.duration}`);
  if (next !== src) {
    writeFileSync(file, next);
    console.log(`scene-${fid(s)}: ${s.duration} с`);
  }
};
for (const s of JSON.parse(readFileSync(`${root}/scenes.json`, 'utf8'))) syncOne(s);

interface Scene {
  n: number | string;
  id?: string;
  duration: number;
  kind?: string;
}
