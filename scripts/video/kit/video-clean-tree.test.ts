// A tree "fresh from Git": without video:prepare there are no generated sketches.js files on disk.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { constants } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { sketchVariants } from '../../../video/_shared/build-sketch-variants.ts';
import { filmCopies, ROOT } from '../../../video/_shared/film-copies.ts';
import type { materializeShared } from '../captions/support/shared-films.ts';

const repo = resolve(import.meta.dirname, '../../..');
const HELPERS = 'scripts/video/captions/support';

/** Copy of tracked video files and test helpers into a temporary directory. */
const cleanTree = async (): Promise<string> => {
  // realpath: on macOS tmpdir is a symlink, while commands compare their real path with argv
  const dir = await realpath(await mkdtemp(join(tmpdir(), 'clean-tree-')));
  const tracked = execFileSync('git', ['ls-files', '-z', '--', 'video', HELPERS], {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  for (const file of tracked.split('\0').filter(Boolean)) {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await copyFile(join(repo, file), join(dir, file), constants.COPYFILE_FICLONE);
  }
  // GSAP is not vendored: the film copy lives in the npm package, so a fresh clone has it only
  // after npm install; the clean tree gets the very package file the real tree resolved.
  const gsap = join('node_modules', 'gsap', 'dist', 'gsap.min.js');
  await mkdir(dirname(join(dir, gsap)), { recursive: true });
  await copyFile(join(repo, gsap), join(dir, gsap), constants.COPYFILE_FICLONE);
  await writeFile(join(dir, 'package.json'), '{"type":"module"}');
  return dir;
};

/** Generated sources and the clips they are laid out into. */
const built = sketchVariants(ROOT.shared);
const usesBuilt = filmCopies().flatMap((copy) => {
  const variant = built.find(({ path }) => path === copy.source);
  return variant ? [{ ...copy, text: variant.text }] : [];
});

const isHelper = (value: unknown): value is { materializeShared: typeof materializeShared } =>
  typeof value === 'object' &&
  value !== null &&
  'materializeShared' in value &&
  typeof value.materializeShared === 'function';

await test('материализация ролика собирает sketches.js без video:prepare', async () => {
  const dir = await cleanTree();
  try {
    const module: unknown = await import(pathToFileURL(join(dir, HELPERS, 'shared-films.ts')).href);
    assert.ok(isHelper(module));
    assert.ok(usesBuilt.length > 0);
    for (const { film, text } of usesBuilt) {
      const out = join(dir, 'out', film);
      await module.materializeShared(film, out);
      assert.equal(await readFile(join(out, 'kit/sketches.js'), 'utf8'), text, film);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

await test('film-copies --check: копия без источника названа, а не ENOENT', async () => {
  const dir = await cleanTree();
  try {
    // previous working copy after pull: the clip copy remains, the source is no longer in Git
    const copy = usesBuilt[0]!;
    const left = join(dir, 'video', copy.path);
    await mkdir(dirname(left), { recursive: true });
    await writeFile(left, copy.text);
    const run = (script: string, ...args: string[]) =>
      spawnSync(process.execPath, [script, ...args], {
        cwd: dir,
        encoding: 'utf8',
      });
    const stale = run('video/_shared/film-copies.ts', '--check');
    assert.equal(stale.status, 1, stale.stderr);
    assert.match(stale.stderr, /источника нет на диске, выполните npm run video:prepare/u);
    assert.ok(stale.stderr.includes(copy.path), stale.stderr);
    assert.doesNotMatch(stale.stderr, /ENOENT/u);
    // same copy matches after building the variants
    assert.equal(run('video/_shared/build-sketch-variants.ts').status, 0);
    const prepared = run('video/_shared/film-copies.ts', '--check');
    assert.equal(prepared.status, 0, prepared.stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
