#!/usr/bin/env node
// kit/sketches.js shared by several films isn't kept in Git: preparation builds it from video/_shared/sketches
// from the sketch set of the film the variant is named after (sketch-sets.json). film-copies.ts lays it into the films.
// node video/_shared/build-sketch-variants.ts writes
// node video/_shared/build-sketch-variants.ts --check only verifies existing ones (code 1 on mismatch)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bundle } from './tools/build/build-sketches.ts';

const VARIANT = /^_shared\/variants\/([^/]+)\/kit\/sketches\.js$/u;
const record = (file: string): Record<string, unknown> => {
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isRecord(value)) throw new Error(`${file}: нужен JSON-объект`);
  return value;
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Variants from film-copies.json: the generated file's path and its content. */
export const sketchVariants = (shared: string): { path: string; text: string }[] => {
  const sets = record(resolve(shared, 'sketch-sets.json'));
  return Object.keys(record(resolve(shared, 'film-copies.json'))).flatMap((source) => {
    const film = VARIANT.exec(source)?.[1];
    if (!film) return [];
    const set = sets[film];
    if (!isRecord(set)) throw new Error(`sketch-sets.json: нет набора для варианта ${film}`);
    const sketches = Object.entries(set)
      .map(([target, from]): [string, string] => [
        target.replace(/\.svg$/u, ''),
        resolve(shared, 'sketches', String(from)),
      ])
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return [{ path: resolve(shared, '..', source), text: bundle(sketches) }];
  });
};

/** Text of a generated file; undefined when it is not built yet. */
const builtText = (path: string): string | undefined => {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
};

/** Existing files that have diverged from the set. */
export const staleVariants = (shared: string): string[] =>
  sketchVariants(shared)
    .filter(({ path, text }) => ![undefined, text].includes(builtText(path)))
    .map(({ path }) => path);

export const writeVariants = (shared: string): number => {
  const all = sketchVariants(shared);
  for (const { path, text } of all) {
    if (builtText(path) !== text) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }
  return all.length;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const shared = dirname(fileURLToPath(import.meta.url));
  if (process.argv.includes('--check')) {
    const stale = staleVariants(shared);
    for (const path of stale) console.error(`${path} отстал от своих скетчей`);
    if (stale.length) process.exit(1);
  } else {
    console.log(`порождаемые sketches.js собраны (${writeVariants(shared)})`);
  }
}
