import '../../lib/git-test-env.ts';

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import test from 'node:test';
import { Script } from 'node:vm';

import { alignments } from '../../../video/_shared/build-alignment.ts';
import {
  applyHunks,
  BANNER,
  configPath,
  generated,
  kitDrift,
  kitFatal,
  ROOT,
  targetDir,
  targets,
} from '../../../video/_shared/build-kit.ts';
import { sketchVariants } from '../../../video/_shared/build-sketch-variants.ts';
import { duplicateGroups } from '../../../video/_shared/dedupe.ts';
import { copyDrift, filmCopies, prepareCopies } from '../../../video/_shared/film-copies.ts';
import {
  copies,
  drift,
  EXCEPT,
  filmFiles,
  films,
  missing,
  shared,
} from '../../../video/_shared/sync.ts';
import { materializeShared } from '../captions/support/shared-films.ts';
import { readImagesManifest } from '../release/media-images.ts';

await test('the bottom probe waits for the body and retries on the next mutation', () => {
  const source = readFileSync(join('video', '_shared', 'tools', 'scene', 'bb-probe.ts'), 'utf8');
  const frames: (() => void)[] = [];
  const changes: (() => void)[] = [];
  const queries: string[] = [];
  const body = {
    querySelectorAll(selector: string) {
      queries.push(selector);
      return [];
    },
  };
  let ready = false;
  new Script(stripTypeScriptTypes(source)).runInNewContext({
    document: {
      documentElement: {},
      querySelector: (name: string) => (ready && name === 'body' ? body : null),
    },
    requestAnimationFrame: (run: () => void) => frames.push(run),
    MutationObserver: function observer(collect: () => void) {
      return { observe: () => changes.push(collect) };
    },
  });
  assert.equal(frames.length, 1);
  frames.shift()?.();
  assert.deepEqual(queries, []);
  ready = true;
  changes.shift()?.();
  assert.equal(frames.length, 1);
  frames.shift()?.();
  assert.deepEqual(queries, ['*']);
});

// Fixture: lists and variants are copied, generated kit.js is built by a common source
// into a temp directory. Mutations below touch only the fixture, working copies are untouched.
const withFixture = (check: (root: typeof ROOT) => void) => {
  const dir = mkdtempSync(join(tmpdir(), 'kit-fixture-'));
  cpSync(ROOT.targets, join(dir, 'targets'), { recursive: true });
  cpSync(ROOT.variants, join(dir, 'variants'), { recursive: true });
  const root = {
    ...ROOT,
    video: join(dir, 'video'),
    targets: join(dir, 'targets'),
    variants: join(dir, 'variants'),
  };
  mkdirSync(root.video);
  for (const film of targets(root)) {
    const kitDir = targetDir(film, root);
    mkdirSync(kitDir, { recursive: true });
    writeFileSync(join(kitDir, 'kit.js'), generated(film, root));
  }
  try {
    check(root);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const editConfigs = (root: typeof ROOT, film: string, config: object): void => {
  const file = configPath(root);
  const all: unknown = JSON.parse(readFileSync(file, 'utf8'));
  assert.ok(all !== null && typeof all === 'object');
  writeFileSync(file, JSON.stringify({ ...all, [film]: config }));
};

await test('общие tools и kit роликов совпадают с эталоном video/_shared (node video/_shared/sync.ts)', () => {
  assert.deepEqual(drift(), []);
});

await test('под video/ нет двух файлов с одинаковым содержимым', () => {
  assert.deepEqual(duplicateGroups(), []);
});

await test('дубли ловятся по Git-индексу, ссылки не в счёт', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dedupe-fixture-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const files = new Map([
      ['video/_shared/assets/fonts/inter-latin.woff2', 'font'],
      ['video/block-0/film/assets/fonts/inter-latin.woff2', 'font'],
    ]);
    for (const [path, body] of files) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), body);
    }
    symlinkSync(
      '../../_shared/assets/fonts/inter-latin.woff2',
      join(dir, 'video/block-0/film/link'),
    );
    symlinkSync(
      '../../_shared/assets/fonts/inter-latin.woff2',
      join(dir, 'video/block-0/film/link2'),
    );
    execFileSync('git', ['add', '-A'], { cwd: dir });
    const groups = duplicateGroups(dir);
    assert.equal(groups.length, 1);
    const group = groups[0];
    assert.ok(group !== undefined);
    assert.deepEqual([...group].sort(), [
      'video/_shared/assets/fonts/inter-latin.woff2',
      'video/block-0/film/assets/fonts/inter-latin.woff2',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

await test('подготовка общих файлов не требует копий на чистом клоне', () => {
  const all = copies();
  assert.ok(all.length > 700, `копий: ${all.length}`);
  // GSAP comes from the npm package `gsap`; every other shared file is sourced from video/_shared.
  assert.ok(
    all.every(
      (copy) =>
        copy.source.includes('/video/_shared/') ||
        (copy.rel === 'assets/gsap.min.js' && copy.source.includes('/node_modules/gsap/dist/')),
    ),
  );
  assert.ok(all.some((copy) => copy.rel === 'assets/gsap.min.js'));
  assert.ok(all.some((copy) => copy.rel === 'hyperframes.json'));
  assert.ok(all.some((copy) => copy.rel === 'CLAUDE.md'));
  // On a clean clone all copies are missing: `prepare` creates them, `--check` does not fail.
  assert.ok(missing().length <= all.length);
});

await test('подготовка учитывает состав ролика из film-files.json', () => {
  const filmsFor = (rel: string): string[] =>
    copies()
      .filter((copy) => copy.rel === rel)
      .map((copy) => copy.film);
  assert.equal(filmsFor('tools/scene.ts').includes('landing-route'), false);
  assert.equal(filmsFor('tools/scene.ts').includes('block-0'), true);
  const withoutTestSketch = [
    'block-0',
    'block-0a',
    'block-dark-factory',
    'intent-overview',
    'landing-route',
  ];
  for (const film of withoutTestSketch) {
    assert.equal(filmsFor('tools/test-sketch.ts').includes(film), false, film);
  }
  assert.equal(filmsFor('tools/test-sketch.ts').includes('block-i1'), true);
  assert.equal(filmsFor('tools/test-sketch.ts').includes('block-delivery'), true);
});

await test('film-files.json покрывает все ролики и ссылается только на общие файлы', () => {
  const files = filmFiles();
  assert.deepEqual(Object.keys(files).sort(), films());
  const known = new Set(shared());
  const used = new Set<string>();
  for (const [film, rels] of Object.entries(files)) {
    for (const rel of rels) {
      assert.ok(known.has(rel), `${film}: ${rel} нет в video/_shared`);
      assert.equal(
        EXCEPT[rel]?.includes(film) ?? false,
        false,
        `${film}: ${rel} — вариант из EXCEPT`,
      );
      used.add(rel);
    }
  }
  for (const rel of known) assert.ok(used.has(rel), `общий файл не входит ни в один ролик: ${rel}`);
});

await test('копии роликов: пишутся в пустое место, изменённую автором не затирают', () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-copies-'));
  try {
    const root = { shared: join(dir, '_shared'), video: dir };
    const scene = join(dir, 'alpha/film/assets/vo/scene-1.alignment.json');
    const block = join(dir, 'alpha/film/assets/vo/block-1.alignment.json');
    mkdirSync(root.shared);
    mkdirSync(dirname(scene), { recursive: true });
    writeFileSync(join(root.shared, 'film-copies-voice.json'), '{"alpha":{"block-1":"scene-1"}}');
    writeFileSync(scene, 'one');
    assert.equal(prepareCopies(root).written, 1);
    const prepared = join(dir, '.film-copies.json');
    utimesSync(prepared, 1, 1);
    prepareCopies(root);
    assert.equal(statSync(prepared).mtimeMs, 1000);
    assert.equal(readFileSync(block, 'utf8'), 'one');
    // source updated, nobody touched the copy — it is updated
    writeFileSync(scene, 'two');
    assert.equal(prepareCopies(root).written, 1);
    assert.equal(readFileSync(block, 'utf8'), 'two');
    // a new voice-over in the copy stays, --check reports the divergence
    writeFileSync(block, 'paid take');
    assert.deepEqual(prepareCopies(root).kept, ['alpha/film/assets/vo/block-1.alignment.json']);
    assert.equal(readFileSync(block, 'utf8'), 'paid take');
    assert.deepEqual(copyDrift(root), ['alpha/film/assets/vo/block-1.alignment.json']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

await test('film-copies.ts как команда: раскладывает копии, --check падает на изменённой', () => {
  // realpath: on macOS tmpdir is a symlink, and the command compares its real path with argv
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'film-copies-cli-')));
  try {
    const script = join(dir, '_shared/film-copies.ts');
    mkdirSync(dirname(script));
    cpSync(join(import.meta.dirname, '../../../video/_shared/film-copies.ts'), script);
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    writeFileSync(
      join(dir, '_shared/film-copies.json'),
      '{"_shared/a.css":["alpha/film/kit/a.css"]}',
    );
    writeFileSync(join(dir, '_shared/a.css'), 'one');
    const cli = (...args: string[]) =>
      spawnSync(process.execPath, [script, ...args], {
        encoding: 'utf8',
      });
    assert.equal(cli().status, 0);
    assert.equal(readFileSync(join(dir, 'alpha/film/kit/a.css'), 'utf8'), 'one');
    assert.equal(cli('--check').status, 0);
    writeFileSync(join(dir, 'alpha/film/kit/a.css'), 'two');
    const failed = cli('--check');
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /alpha\/film\/kit\/a\.css отличается/u);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

await test('манифесты копий: источники есть в Git или в релизе картинок, копии в Git не лежат', async () => {
  const released = new Set((await readImagesManifest(join(ROOT.video, '..'))).map((i) => i.path));
  const tracked = new Set(
    execFileSync('git', ['ls-files', '-z'], {
      cwd: join(ROOT.video, '..'),
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }).split('\0'),
  );
  const repo = (path: string): string =>
    relative(join(ROOT.video, '..'), path).split(sep).join('/');
  const all = filmCopies();
  // Shared kit/sketches.js and merged alignment are generated by preparation: those are, conversely, not in Git.
  const shared = join(ROOT.video, '_shared');
  const built = new Set([...sketchVariants(shared), ...alignments(shared)].map(({ path }) => path));
  for (const { source, target } of all) {
    const kept = tracked.has(repo(source)) || released.has(repo(source));
    assert.equal(kept, !built.has(source), `Git и источник: ${repo(source)}`);
    assert.equal(tracked.has(repo(target)), false, `копия в Git: ${repo(target)}`);
  }
  assert.equal(new Set(all.map((copy) => copy.target)).size, all.length);
});

function copyFilmFixture(sourceFilm: string, destination: string) {
  cpSync(sourceFilm, destination, {
    recursive: true,
    filter: (source) => {
      const path = relative(sourceFilm, source);
      return (
        !path.split(sep).some((part) => ['renders', 'work', 'snapshots'].includes(part)) &&
        !/\.(?:mp3|wav|m4a|aac|flac|mp4)$/u.test(path)
      );
    },
  });
}

await test('копирование фикстуры из checkout внутри work сохраняет скрипт сборки', () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-copy-'));
  try {
    const sourceFilm = join(dir, 'work', 'repo', 'video', 'landing-route', 'film');
    const film = join(dir, 'fixture');
    mkdirSync(join(sourceFilm, 'tools'), { recursive: true });
    writeFileSync(join(sourceFilm, 'tools/build.ts'), 'export {};\n');
    mkdirSync(join(sourceFilm, 'work'));
    copyFilmFixture(sourceFilm, film);
    assert.ok(existsSync(join(film, 'tools/build.ts')));
    assert.equal(existsSync(join(film, 'work')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

await test('сборка берёт словарь из _shared и не затирает его', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-build-'));
  try {
    const film = join(dir, 'film');
    await materializeShared('block-0', film);
    const terms = '[["тест","TEST-ONLY"]]\n';
    writeFileSync(join(film, 'terms.json'), terms);
    writeFileSync(join(film, 'scenes.json'), JSON.stringify([{ n: 1, duration: 2 }]));
    mkdirSync(join(film, 'compositions'), { recursive: true });
    writeFileSync(join(film, 'compositions/scene-01.html'), '<div></div>\n');
    execFileSync(process.execPath, ['tools/build-index.ts'], { cwd: film, stdio: 'pipe' });
    assert.equal(readFileSync(join(film, 'terms.json'), 'utf8'), terms);
    assert.match(
      readFileSync(join(film, 'index.html'), 'utf8'),
      /window\.KIT_TERMS = \[\["тест","TEST-ONLY"\]\]/u,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

await test('порождаемые kit.js совпадают с частями и вариантами video/_shared/kit (node video/_shared/build-kit.ts)', () => {
  assert.deepEqual(kitDrift(), []);
});

await test('applyHunks: совпавший хунк заменяет строки со сдвигом', () => {
  assert.equal(
    applyHunks('a\nb\nc\n', [{ start: 1, remove: ['a'], add: ['A', 'A2'] }]),
    'A\nA2\nb\nc\n',
  );
});

await test('applyHunks: несовпавший хунк рвёт сборку', () => {
  assert.throws(
    () => applyHunks('a\nb\nc\n', [{ start: 2, remove: ['x'], add: ['y'] }]),
    /хунк 1 \(строка 2\) не совпал с эталоном/u,
  );
});

await test('фикстура со списками и порождёнными копиями проходит проверку', () => {
  withFixture((root) => {
    assert.deepEqual(kitDrift(root), []);
  });
});

await test('kitDrift: копия с баннером вне списков — расхождение', () => {
  withFixture((root) => {
    const list = join(root.targets, 'lane-4.txt');
    writeFileSync(list, readFileSync(list, 'utf8').replace(/^block-r1\n/mu, ''));
    writeFileSync(
      join(targetDir('block-r1', root), 'kit.js'),
      `${BANNER}/* копия после выпадения из списка */\n`,
    );
    const found = kitDrift(root);
    assert.ok(
      found.some(
        (line) => line.includes('block-r1') && line.includes('нет ни в одном списке полос'),
      ),
      found.join('\n'),
    );
  });
});

await test('kitDrift: конфиг без строки в списках — сирота', () => {
  withFixture((root) => {
    // unlisted-film is in no band: its config is an orphan.
    editConfigs(root, 'unlisted-film', { variant: 'H' });
    const found = kitDrift(root);
    assert.ok(
      found.some(
        (line) =>
          line.includes('unlisted-film') && line.includes('не указан ни в одном списке полос'),
      ),
      found.join('\n'),
    );
  });
});

await test('kitDrift: ролик в двух списках полос — расхождение', () => {
  withFixture((root) => {
    const list = join(root.targets, 'lane-2.txt');
    writeFileSync(list, `${readFileSync(list, 'utf8')}block-r1\n`);
    const found = kitDrift(root);
    assert.ok(
      found.some((line) => line.includes('block-r1') && line.includes('указан дважды')),
      found.join('\n'),
    );
  });
});

await test('kitFatal: конфиг ролика без bodySha256 — расхождение', () => {
  withFixture((root) => {
    editConfigs(root, 'block-r1', { variant: 'B' });
    const found = kitFatal(root);
    assert.ok(
      found.some((line) => line.includes('block-r1') && line.includes('нет bodySha256')),
      found.join('\n'),
    );
  });
});

await test('kitFatal: вариант без bodySha256 — расхождение', () => {
  withFixture((root) => {
    const file = join(root.variants, 'F.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\s*"bodySha256": "[0-9a-f]+",/u, ''));
    assert.ok(
      kitFatal(root).some(
        (line) => line.includes('variants/F.json') && line.includes('нет bodySha256'),
      ),
    );
  });
});
