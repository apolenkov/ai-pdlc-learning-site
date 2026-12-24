#!/usr/bin/env node
// A long scene's timings are stored in Git in parts (file size limit); the film reads one JSON.
// Preparation joins the parts from video/_shared/alignment byte for byte.
// node video/_shared/build-alignment.ts writes the missing ones
// node video/_shared/build-alignment.ts --check only verifies existing ones (code 1 on mismatch)
// A modified file (new voiceover) is not overwritten: move it into the parts.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isObject } from './json-guards.ts';

type Alignment = Record<string, unknown[]>;

const isPart = (value: unknown): value is Alignment =>
  isObject(value) && Object.values(value).every((item) => Array.isArray(item));

const here = dirname(fileURLToPath(import.meta.url));

/** Scene paths and their joined text: alignment/<film>/<scene>.<number>.json in number order. */
export const alignments = (shared = here): { path: string; text: string }[] => {
  const root = resolve(shared, 'alignment');
  if (!existsSync(root)) return [];
  return readdirSync(root).flatMap((film) => {
    const scenes = new Map<string, Alignment>();
    const names = readdirSync(resolve(root, film)).sort((a, b) =>
      a.localeCompare(b, 'en', { numeric: true }),
    );
    for (const name of names) {
      const part: unknown = JSON.parse(readFileSync(resolve(root, film, name), 'utf8'));
      if (!isPart(part)) throw new Error(`${name}: нужен объект из массивов`);
      const scene = name.replace(/\.\d+\.json$/u, '');
      const whole = scenes.get(scene) ?? {};
      for (const [key, values] of Object.entries(part))
        whole[key] = [...(whole[key] ?? []), ...values];
      scenes.set(scene, whole);
    }
    return [...scenes].map(([scene, whole]) => ({
      path: resolve(shared, '..', film, 'film/assets/vo', `${scene}.alignment.json`),
      text: JSON.stringify(whole),
    }));
  });
};

/** Existing files that have diverged from the parts. */
export const staleAlignments = (shared = here): string[] =>
  alignments(shared)
    .filter(({ path, text }) => existsSync(path) && readFileSync(path, 'utf8') !== text)
    .map(({ path }) => path);

export const writeAlignments = (shared = here): void => {
  for (const { path, text } of alignments(shared)) {
    mkdirSync(dirname(path), { recursive: true });
    try {
      // The wx flag creates the file or fails: an existing one is never overwritten.
      writeFileSync(path, text, { flag: 'wx' });
    } catch (error) {
      if (!isObject(error) || error['code'] !== 'EEXIST') throw error;
    }
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) writeAlignments();
  const stale = staleAlignments();
  for (const path of stale) console.error(`${path} расходится с частями video/_shared/alignment`);
  if (stale.length) process.exit(1);
}
