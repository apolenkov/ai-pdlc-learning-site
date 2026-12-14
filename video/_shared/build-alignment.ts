#!/usr/bin/env node
// Тайминги длинной сцены лежат в Git частями (лимит размера файла), ролик читает один JSON.
// Подготовка склеивает части из video/_shared/alignment байт в байт.
//   node video/_shared/build-alignment.ts          записывает недостающие
//   node video/_shared/build-alignment.ts --check  только сверяет имеющиеся (код 1 при расхождении)
// Изменённый файл (новая озвучка) не затирается: перенесите его в части.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isObject } from './json-guards.ts';

type Alignment = Record<string, unknown[]>;

const isPart = (value: unknown): value is Alignment =>
  isObject(value) && Object.values(value).every((item) => Array.isArray(item));

const here = dirname(fileURLToPath(import.meta.url));

/** Пути сцен и их склеенный текст: alignment/<ролик>/<сцена>.<номер>.json по порядку номеров. */
export const alignments = (shared = here): { path: string; text: string }[] => {
  const root = resolve(shared, 'alignment');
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

/** Имеющиеся файлы, разошедшиеся с частями. */
export const staleAlignments = (shared = here): string[] =>
  alignments(shared)
    .filter(({ path, text }) => existsSync(path) && readFileSync(path, 'utf8') !== text)
    .map(({ path }) => path);

export const writeAlignments = (shared = here): void => {
  for (const { path, text } of alignments(shared)) {
    if (existsSync(path)) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) writeAlignments();
  const stale = staleAlignments();
  for (const path of stale) console.error(`${path} расходится с частями video/_shared/alignment`);
  if (stale.length) process.exit(1);
}
