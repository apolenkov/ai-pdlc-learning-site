#!/usr/bin/env node
// Общий на несколько роликов kit/sketches.js не лежит в Git: подготовка собирает его из video/_shared/sketches
// по набору ролика, чьим именем назван вариант (sketch-sets.json). В ролики его раскладывает film-copies.ts.
//   node video/_shared/build-sketch-variants.ts          записывает
//   node video/_shared/build-sketch-variants.ts --check  только сверяет имеющиеся (код 1 при расхождении)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from './tools/build-sketches.ts';

const VARIANT = /^_shared\/variants\/([^/]+)\/kit\/sketches\.js$/u;
const record = (file: string): Record<string, unknown> => {
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isRecord(value)) throw new Error(`${file}: нужен JSON-объект`);
  return value;
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Варианты из film-copies.json: путь порождаемого файла и его содержимое. */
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

/** Имеющиеся файлы, разошедшиеся с набором. */
export const staleVariants = (shared: string): string[] =>
  sketchVariants(shared)
    .filter(({ path, text }) => existsSync(path) && readFileSync(path, 'utf8') !== text)
    .map(({ path }) => path);

export const writeVariants = (shared: string): number => {
  const all = sketchVariants(shared);
  for (const { path, text } of all) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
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
