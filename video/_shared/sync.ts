#!/usr/bin/env node
// Single source for shared film files: video/_shared → video/<film>/film.
// node video/_shared/sync.ts materializes missing and stale copies
// node video/_shared/sync.ts --check only verifies (code 1 on mismatch of existing copies)
// Copies aren't kept in Git: they're enumerated in .gitignore, the source is this directory. Just as
// build-kit.ts builds kit.js instead of keeping the shared file in every film. The one exception is GSAP:
// its source is the npm package `gsap`, not this directory (see THIRD_PARTY_NOTICES.md).
// A film's make-up is set by the film-files.json manifest: films have different tool sets and kit.
// Dictionaries and sketch sets are set by the terms-films.json and sketch-sets.json manifests.
// Preparation remembers what it laid out itself in video/.prepared-files.json and deletes only that.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const video = resolve(here, '..');
/** Roots for tests: the fixture replaces them with a temp directory. */
export const ROOT = { shared: here, video };

// The exceptions are variants that can't be replaced without rebuilding the published film.
// They stay in the film and aren't part of the agreed duplicate-check set.
export const EXCEPT: Record<string, string[]> = {
  'tools/build-index.ts': ['block-0a', 'block-p4', 'block-r2', 'intent-overview', 'landing-route'],
  'tools/build-map.ts': ['block-0', 'block-0a'],
  'tools/build-poster.ts': ['block-0a'],
  'tools/make-vtt.ts': ['landing-route'],
  'tools/scene.ts': ['block-0a', 'landing-route'],
  'tools/test-kit.ts': ['block-0a'],
  'tools/test-sketch.ts': ['block-0', 'block-0a'],
  'kit/components.css': ['landing-route'],
  'kit/people.js': ['intent-overview', 'landing-route'],
};
// General sound-production tools run from the repo root; reels have no copies.
export const CROSS_FILM =
  /^tools\/(?:sfx-.*\.ts|bed-loop\.ts|mix-ducked\.ts|voice-only(?:-plan|-p6)?\.ts|duck(?:-analysis|-audio|-chart)?\.ts|duck\.py)$/u;

export const films = (root = ROOT) =>
  readdirSync(root.video)
    .filter((d) => d !== '_shared' && existsSync(`${root.video}/${d}/film`))
    .sort();
const blockFilms = (root = ROOT) => films(root).filter((d) => d.startsWith('block-'));

const manifest = <T>(name: string, root = ROOT): T =>
  JSON.parse(readFileSync(resolve(root.shared, name), 'utf8'));
export const sketchSets = (root = ROOT) => manifest<Sketches>('sketch-sets.json', root);
export const termsFilms = (root = ROOT) =>
  manifest<Record<string, string>>('terms-films.json', root);
export const filmFiles = (root = ROOT) =>
  manifest<Record<string, string[]>>('film-files.json', root);

const topFiles = (dir: string, root = ROOT) =>
  readdirSync(resolve(root.shared, dir))
    .filter((f) => !f.endsWith('.d.mts') && statSync(resolve(root.shared, dir, f)).isFile())
    .sort();

// Tools stand in subject subfolders of tools/; copies still go flat into film/tools,
// so the manifest names `tools/<name>.ts` and the source is looked up by file name.
const TOOL_FILE = /\.(?:ts|mts|js|mjs|cjs)$/u;
const toolSources = (root = ROOT) => {
  const walk = (dir: string): [string, string][] =>
    readdirSync(resolve(root.shared, dir), { withFileTypes: true }).flatMap((entry) => {
      if (entry.isDirectory()) return walk(`${dir}/${entry.name}`);
      if (!TOOL_FILE.test(entry.name) || entry.name.endsWith('.d.mts')) return [];
      return [[entry.name, `${dir}/${entry.name}`]];
    });
  const sources = new Map<string, string>();
  for (const [name, path] of walk('tools').sort()) {
    const rel = `tools/${name}`;
    const previous = sources.get(rel);
    if (previous !== undefined)
      throw new Error(
        `video/_shared/tools: имя ${name} встречается дважды (${previous} и ${path})`,
      );
    sources.set(rel, path);
  }
  return sources;
};

const sharedSource = (rel: string, root = ROOT) =>
  resolve(root.shared, toolSources(root).get(rel) ?? rel);

// GSAP isn't vendored in the tree: the npm package is the source of the film copy (THIRD_PARTY_NOTICES.md).
const gsapPackageFile = (root = ROOT): string => {
  // A fixture must use its own package, even when the course has GSAP installed.
  const file = resolve(root.video, '..', 'node_modules', 'gsap', 'dist', 'gsap.min.js');
  if (!existsSync(file))
    throw new Error(
      `gsap не найден: ${file}; выполните npm install — из пакета готовятся копии роликов`,
    );
  return root.video === ROOT.video
    ? fileURLToPath(import.meta.resolve('gsap/dist/gsap.min.js'))
    : file;
};

// Shared files that may be copied into reels; what a reel gets is defined by film-files.json.
export const shared = (root = ROOT) =>
  [...toolSources(root).keys(), ...topFiles('kit', root).map((f) => `kit/${f}`)].filter(
    (rel) => !CROSS_FILM.test(rel),
  );

/** Full copy list: source → place in the film. */
export const copies = (root = ROOT) => {
  const out: Copy[] = [];
  const add = (source: string, film: string, rel: string) =>
    out.push({ source, target: `${root.video}/${film}/film/${rel}`, film, rel });
  const sketches = sketchSets(root);
  const terms = termsFilms(root);
  const files = filmFiles(root);
  const gsapFile = gsapPackageFile(root);
  for (const film of films(root)) {
    for (const rel of files[film] ?? []) {
      if (EXCEPT[rel]?.includes(film)) continue;
      add(sharedSource(rel, root), film, rel);
    }
    if (terms[film]) add(sharedSource(terms[film], root), film, 'terms.json');
    for (const [target, source] of Object.entries(sketches[film] ?? {})) {
      add(resolve(root.shared, 'sketches', source), film, `assets/sketches/${target}`);
    }
    for (const name of topFiles('assets/fonts', root)) {
      add(sharedSource(`assets/fonts/${name}`, root), film, `assets/fonts/${name}`);
    }
    add(gsapFile, film, 'assets/gsap.min.js');
    if (existsSync(resolve(root.shared, 'film/hyperframes.json')))
      add(sharedSource('film/hyperframes.json', root), film, 'hyperframes.json');
  }
  for (const film of blockFilms(root)) {
    for (const name of ['AGENTS.md', 'CLAUDE.md'])
      add(sharedSource('film/AGENTS.md', root), film, name);
  }
  return out;
};

/** Copies present on disk that differ from the source. */
export const drift = (root = ROOT) => {
  const out = [];
  for (const { source, target, film, rel } of copies(root)) {
    if (!existsSync(target)) continue;
    if (!readFileSync(target).equals(readFileSync(source)))
      out.push(`${film}: ${rel} отличается от video/_shared`);
  }
  return out;
};

/** Copies not yet created: `npm run video:prepare` creates them. */
export const missing = (root = ROOT) => copies(root).filter(({ target }) => !existsSync(target));

const repoRoot = (root = ROOT) => resolve(root.video, '..');

/** Ledger of files laid out by prepare: it may delete only those. */
const ledgerPath = (root = ROOT) => resolve(root.video, '.prepared-files.json');

const readLedger = (root = ROOT) => {
  // Ledger missing or corrupt: nothing to delete, foreign files matter more than a leftover copy.
  try {
    const file = ledgerPath(root);
    const legacy = resolve(repoRoot(root), '.cache', 'video-shared.json');
    const data: { files: string[]; legacySketches?: Sketches } = JSON.parse(
      readFileSync(existsSync(file) ? file : legacy, 'utf8'),
    );
    const files = Array.isArray(data.files)
      ? data.files.filter(
          (path) =>
            typeof path === 'string' &&
            /^video\/[^/]+\/film\/.+/u.test(path) &&
            !path.split('/').some((part) => ['', '.', '..'].includes(part)),
        )
      : [];
    return { files, legacySketches: data.legacySketches };
  } catch {
    return { files: [] };
  }
};

/** Git-tracked paths: prepare leaves them alone even when a name matches a shared file. */
const trackedFiles = (root = ROOT) => {
  const cwd = repoRoot(root);
  try {
    const listing = execFileSync('git', ['-C', cwd, 'ls-files', '-z', '--', 'video'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return new Set(listing.split('\0').filter(Boolean));
  } catch (error) {
    const stderr =
      typeof (error! as { stderr?: string })?.stderr === 'string'
        ? (error! as { stderr?: string }).stderr!.trim()
        : String(error);
    throw new Error(
      `git ls-files не прочитал список отслеживаемых файлов в ${cwd}: ${stderr}. ` +
        'Без него подготовка не удаляет файлы роликов; запустите команду из Git-клона.',
      { cause: error },
    );
  }
};

// The FS itself normalizes names to actual case. On a case-sensitive
// volume, adjacent One.svg and one.svg stay distinct paths.
const diskPath = (path: string) => (existsSync(path) ? realpathSync.native(path) : path);
const pathSet = (repo: string, paths: string[]) =>
  new Set(paths.map((path) => diskPath(resolve(repo, path))));

const repoPath = (repo: string, target: string) => relative(repo, target).split(sep).join('/');
const digest = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

// Without the ledger, matching a shared source lets you exclude a file from the build,
// but does not prove the right to delete it. The source may have changed since preparation.
const matchLegacySource = (root: typeof ROOT) => {
  const cwd = repoRoot(root);
  const git = (args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const hashes = new Set(
    topFiles('sketches', root)
      .filter((file) => file.endsWith('.svg'))
      .map((file) => digest(resolve(root.shared, 'sketches', file))),
  );
  let historic: Set<string> | undefined;
  return (target: string, hash: string) => {
    if (hashes.has(hash)) return true;
    historic ??= new Set(
      git([
        'log',
        '--all',
        '--raw',
        '--no-abbrev',
        '--no-renames',
        '--format=',
        '--',
        ':(glob)video/_shared/sketches/*.svg',
      ])
        .split('\n')
        .flatMap((line) => line.split(' ', 4).slice(2)),
    );
    return historic.has(git(['hash-object', '--', target]));
  };
};

const legacySketches = (root: typeof ROOT, protectedPaths: Set<string>, prior?: Sketches) => {
  const ignored: Sketches = Object.create(null);
  const matches = prior ? null : matchLegacySource(root);
  for (const film of films(root)) {
    const dir = resolve(root.video, film, 'film/assets/sketches');
    if (!existsSync(dir)) continue;
    const names = prior ? Object.keys(prior[film] ?? {}) : readdirSync(dir);
    for (const name of names) {
      if (!name.endsWith('.svg') || name.includes('/')) continue;
      const target = resolve(dir, name);
      if (!existsSync(target) || protectedPaths.has(diskPath(target)) || !statSync(target).isFile())
        continue;
      const hash = digest(target);
      if (prior ? prior[film]![name] === hash : matches!(target, hash))
        (ignored[film] ??= {})[name] = hash;
    }
  }
  return ignored;
};

const staleCopies = (root: typeof ROOT, files: string[], protectedPaths: Set<string>) => {
  const out = [];
  for (const path of files) {
    const [, film, rel] = /^video\/([^/]+)\/film\/(.+)$/u.exec(path)!;
    const target = resolve(repoRoot(root), path);
    if (existsSync(target) && !protectedPaths.has(diskPath(target)))
      out.push({ film, rel, target });
  }
  return out;
};

const protectedCopies = (all: Copy[], tracked: Set<string>) =>
  new Set([...tracked, ...all.map(({ target }) => diskPath(target))]);

/**
 * Copies dropped from the manifest: `prepare` deletes them, `--check` reports them as a
 * discrepancy.
 */
export const stale = (root = ROOT) => {
  const tracked = pathSet(repoRoot(root), [...trackedFiles(root)]);
  return staleCopies(root, readLedger(root).files, protectedCopies(copies(root), tracked));
};

/** Write missing and stale copies and remove those dropped from the manifest. */
export const prepare = (root = ROOT) => {
  const all = copies(root);
  const found = new Set(drift(root));
  // Git reconciliation before the first write: outside a clone the command refuses and deletes nothing.
  const repo = repoRoot(root);
  const ledger = readLedger(root);
  const previous = pathSet(repo, ledger.files);
  const tracked = pathSet(repo, [...trackedFiles(root)]);
  const protectedPaths = protectedCopies(all, tracked);
  const gone = staleCopies(root, ledger.files, protectedPaths);
  const ignored: Sketches = legacySketches(
    root,
    new Set([...tracked, ...previous]),
    ledger.legacySketches,
  );
  const owned = new Set<string>();
  let written = 0;
  for (const copy of all) {
    const path = repoPath(repo, copy.target);
    if (
      existsSync(copy.target) &&
      !found.has(`${copy.film}: ${copy.rel} отличается от video/_shared`)
    ) {
      const actual = diskPath(copy.target);
      if (previous.has(actual) && !tracked.has(actual)) owned.add(path);
      continue;
    }
    mkdirSync(dirname(copy.target), { recursive: true });
    copyFileSync(copy.source, copy.target);
    if (!tracked.has(diskPath(copy.target))) owned.add(path);
    written++;
  }
  let removed = 0;
  for (const { target } of gone) {
    unlinkSync(target);
    removed++;
  }
  const state = { files: [...owned].sort(), legacySketches: ignored };
  const file = ledgerPath(root);
  const text = `${JSON.stringify(state, null, 2)}\n`;
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, text);
    renameSync(tmp, file);
  }
  return { written, removed, total: all.length, drift: drift(root) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const found = drift();
    const absent = missing();
    const gone = stale();
    if (process.argv.includes('--check')) {
      for (const line of found) console.error(line);
      for (const { film, rel } of gone)
        console.error(`${film}: ${rel} устарел (нет в манифесте); npm run video:prepare`);
      if (absent.length)
        console.error(`не подготовлено: ${absent.length} файл(ов); npm run video:prepare`);
      const bad = found.length > 0 || gone.length > 0;
      console.log(
        bad
          ? 'копии расходятся с video/_shared'
          : `копии совпадают с video/_shared (${copies().length})`,
      );
      process.exit(bad ? 1 : 0);
    }
    const { written, removed } = prepare();
    const left = drift();
    if (left.length) {
      for (const line of left) console.error(line);
      console.error('после подготовки копии всё ещё расходятся с video/_shared.');
      process.exit(1);
    }
    const cleaned = removed ? `, убрано устаревших ${removed}` : '';
    console.log(`подготовлено ${written} файл(ов)${cleaned}; совпадает ${copies().length}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

type Sketches = Record<string, Record<string, string>>;
type Copy = { source: string; target: string; film: string; rel: string };

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };

declare const Object: Omit<ObjectConstructor, 'create'> & { create(proto: null): Sketches };
