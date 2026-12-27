#!/usr/bin/env node
// Identical film files are stored once in Git; preparation lays out the other places.
// node video/_shared/film-copies.ts lays out the copies
// node video/_shared/film-copies.ts --check only verifies existing ones (code 1 on mismatch)
// film-copies.json: source → places (paths from video/). film-copies-voice.json: film →
// { place: source } — names of *.alignment.json inside that film's film/assets/vo.
// Preparation doesn't overwrite a modified copy (new voiceover, edited sketch set): it writes only
// where it's empty or its own previous copy sits. To keep your own version, remove the line from
// the manifest and from .gitignore and add the file to Git.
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
/** Roots for tests: the fixture replaces them with a temp directory. */
export const ROOT: CopiesRoot = { shared: here, video: resolve(here, '..') };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';

/** JSON object from the file; no file means an empty object. */
const readObject = (file: string): Record<string, unknown> => {
  if (!existsSync(file)) return {};
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isRecord(value)) throw new Error(`${file}: нужен JSON-объект`);
  return value;
};
const voicePath = (film: string, name: string): string =>
  `${film}/film/assets/vo/${name}.alignment.json`;

/** Full copy list: source → place in the film. */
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

/** Copies that are on disk and don't match the source; the source may be gone already. */
export const copyDrift = (root: CopiesRoot = ROOT): string[] =>
  filmCopies(root)
    .filter(
      ({ source, target }) =>
        existsSync(target) && (!existsSync(source) || digest(target) !== digest(source)),
    )
    .map(({ path }) => path);

/**
 * The record of what preparation laid out: it uses it to tell its copy from an author-modified
 * one.
 */
const ledgerPath = (root: CopiesRoot): string => resolve(root.video, '.film-copies.json');
const readLedger = (root: CopiesRoot): Record<string, unknown> => {
  try {
    return readObject(ledgerPath(root));
  } catch {
    return {}; // the record is corrupt: modified copies stay put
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
  const file = ledgerPath(root);
  const text = `${JSON.stringify(ledger, null, 2)}\n`;
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, text);
    renameSync(tmp, file);
  }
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
