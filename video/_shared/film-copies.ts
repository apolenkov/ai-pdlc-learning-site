#!/usr/bin/env node
// Одинаковые файлы роликов лежат в Git один раз; остальные места раскладывает подготовка.
//   node video/_shared/film-copies.ts          раскладывает копии
//   node video/_shared/film-copies.ts --check  только сверяет имеющиеся (код 1 при расхождении)
// film-copies.json: источник → места (пути от video/). film-copies-voice.json: ролик →
// { место: источник } — имена *.alignment.json внутри film/assets/vo этого ролика.
// Изменённую копию (новая озвучка, правка набора скетчей) подготовка не затирает: она пишет только
// туда, где пусто или лежит её же прошлая копия. Чтобы оставить свой вариант, уберите строку из
// манифеста и из .gitignore и добавьте файл в Git.
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface CopiesRoot {
  shared: string;
  video: string;
}
export interface FilmCopy {
  source: string;
  target: string;
  path: string;
  film: string;
}

const here = dirname(fileURLToPath(import.meta.url));
/** Корни для тестов: fixture подменяет их временным каталогом. */
export const ROOT: CopiesRoot = { shared: here, video: resolve(here, '..') };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';

/** JSON-объект из файла; нет файла — пустой объект. */
const readObject = (file: string): Record<string, unknown> => {
  if (!existsSync(file)) return {};
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isRecord(value)) throw new Error(`${file}: нужен JSON-объект`);
  return value;
};
const voicePath = (film: string, name: string): string =>
  `${film}/film/assets/vo/${name}.alignment.json`;

/** Полный список копий: источник → место в ролике. */
export const filmCopies = (root: CopiesRoot = ROOT): FilmCopy[] => {
  const out: FilmCopy[] = [];
  const add = (source: string, path: string): void => {
    out.push({
      source: resolve(root.video, source),
      target: resolve(root.video, path),
      path,
      film: path.split('/')[0] ?? path,
    });
  };
  const files = resolve(root.shared, 'film-copies.json');
  for (const [source, targets] of Object.entries(readObject(files))) {
    if (!Array.isArray(targets) || !targets.every(isText))
      throw new Error(`${files}: ${source} — нужен список путей`);
    for (const target of targets) add(source, target);
  }
  const voice = resolve(root.shared, 'film-copies-voice.json');
  for (const [film, names] of Object.entries(readObject(voice))) {
    if (!isRecord(names)) throw new Error(`${voice}: ${film} — нужен объект «место: источник»`);
    for (const [target, source] of Object.entries(names)) {
      if (!isText(source)) throw new Error(`${voice}: ${film}/${target} — нужен текст`);
      add(voicePath(film, source), voicePath(film, target));
    }
  }
  return out;
};

const digest = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

/** Копии, которые есть на диске и не совпадают с источником; источника может уже не быть. */
export const copyDrift = (root: CopiesRoot = ROOT): string[] =>
  filmCopies(root)
    .filter(
      ({ source, target }) =>
        existsSync(target) && (!existsSync(source) || digest(target) !== digest(source)),
    )
    .map(({ path }) => path);

/** Учёт того, что разложила подготовка: по нему она отличает свою копию от изменённой автором. */
const ledgerPath = (root: CopiesRoot): string => resolve(root.video, '.film-copies.json');
const readLedger = (root: CopiesRoot): Record<string, unknown> => {
  try {
    return readObject(ledgerPath(root));
  } catch {
    return {}; // повреждён учёт: изменённые копии остаются на месте
  }
};

export const prepareCopies = (
  root: CopiesRoot = ROOT,
): { written: number; kept: string[]; total: number } => {
  const ledger = readLedger(root);
  const all = filmCopies(root);
  const kept: string[] = [];
  let written = 0;
  for (const { source, target, path } of all) {
    const want = digest(source);
    const have = existsSync(target) ? digest(target) : undefined;
    if (have !== want) {
      if (have !== undefined && have !== ledger[path]) {
        kept.push(path);
        continue;
      }
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
      written++;
    }
    ledger[path] = want;
  }
  const tmp = `${ledgerPath(root)}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(ledger, null, 2)}\n`);
  renameSync(tmp, ledgerPath(root));
  return { written, kept, total: all.length };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const found = copyDrift();
    const sources = new Map(filmCopies().map(({ path, source }) => [path, source]));
    for (const path of found) {
      const source = sources.get(path);
      console.error(
        source && existsSync(source)
          ? `${path} отличается от своего источника`
          : `${path}: источника нет на диске, выполните npm run video:prepare`,
      );
    }
    console.log(
      found.length
        ? 'копии роликов расходятся с источниками'
        : `копии роликов совпадают (${filmCopies().length})`,
    );
    process.exit(found.length ? 1 : 0);
  }
  const { written, kept, total } = prepareCopies();
  for (const path of kept) console.warn(`оставлен свой вариант: ${path} отличается от источника`);
  console.log(`разложено копий роликов: ${written} из ${total}`);
}
