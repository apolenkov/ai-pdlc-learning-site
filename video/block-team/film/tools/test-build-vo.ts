#!/usr/bin/env node
type InvalidBuild = {
  invoke(
    input:
      | Parameters<typeof buildVo>[0]
      | { selectedIds: unknown; minDurations?: unknown; holdReason?: unknown },
  ): void;
}['invoke'];
type InvalidDuration = {
  invoke(a: number | string, b: number | string, id: string): void;
}['invoke'];
type Test = (name: string, body: (t: TestContext) => void) => void;
interface Scene {
  n?: number | string;
  id?: string;
  kind?: string;
  overlay?: boolean;
  tail?: boolean;
  planned?: boolean;
  duration: number;
  audio?: string | null;
  audioDuration?: number;
  chapter?: string;
  title?: string;
  step?: string | number | null;
  of?: string | number;
  header?: { mode: string; total: number };
}
declare const JSON: {
  parse(input: string): Scene[];
  stringify: typeof globalThis.JSON.stringify;
};
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

import { BLOCK_IDS, buildVo, CH, parseArgs, planBuildVo, sceneDuration } from './build-vo.ts';

const tools: string = dirname(fileURLToPath(import.meta.url));
const script = join(tools, 'build-vo.ts');
const alignment = (text: string, end = 3.21) => ({
  characters: Array.from(text),
  character_start_times_seconds: Array.from(text).map((_, i) => (i * end) / text.length),
  character_end_times_seconds: Array.from(text).map((_, i) => ((i + 1) * end) / text.length),
});
const errorCode = (error: unknown): unknown =>
  typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
const snapshot = (directory: string) =>
  Object.fromEntries(
    readdirSync(directory, { encoding: 'utf8', recursive: true })
      .sort()
      .flatMap<[string, string]>((name) => {
        try {
          return [[name, readFileSync(join(directory, name)).toString('base64')]];
        } catch (error) {
          if (errorCode(error) !== 'EISDIR') throw error;
          return [];
        }
      }),
  );
const fixture = (t: TestContext) => {
  const directory = mkdtempSync(join(tools, '.test-build-vo-'));
  t.after(() => {
    assert.equal(dirname(directory), tools);
    assert.ok(directory.startsWith(join(tools, '.test-build-vo-')));
    rmSync(directory, { recursive: true, force: true });
  });
  const root = join(directory, 'film'),
    active = join(root, 'assets/vo'),
    source = join(root, 'assets/vo');
  mkdirSync(active, { recursive: true });
  mkdirSync(source, { recursive: true });
  const blocks = Object.fromEntries(BLOCK_IDS.map((id) => [id, `Новый текст ${id}.`]));
  const blockText = (id: string): string => blocks[id] ?? assert.fail(`нет блока ${id} в фикстуре`);
  writeFileSync(
    join(directory, 'storyboard.md'),
    BLOCK_IDS.map(
      (id) => `**${id.replace('b', 'б').replace('m', 'м')}. Блок** ${blockText(id)}`,
    ).join('\n'),
  );
  const scenes: (Scene & {
    custom: string[] | { id: string };
    header: { mode: string; total: number; extra: string };
  })[] = BLOCK_IDS.flatMap((id, i) => {
    const dataFiles: [string, string][] = [
      ['mp3', `leveled old ${id}`],
      ['alignment.json', `old alignment bytes ${id}\n`],
    ];
    for (const [suffix, data] of dataFiles)
      writeFileSync(join(active, `scene-${id}.${suffix}`), data);
    writeFileSync(
      join(active, `scene-${id.padStart(2, '0')}.alignment.js`),
      `old JS bytes ${id}\n`,
    );
    const scene = {
      n: /^\d+$/.test(id) ? Number(id) : id,
      duration: i + 10.75,
      audioDuration: i + 8.125,
      chapter: `old ${id}`,
      title: `old ${id}`,
      step: i,
      header: { mode: 'parts', total: 5, extra: 'preserve' },
      audio: `assets/vo/scene-${id}.mp3`,
      custom: { id },
    };
    return /^[1-5]$/.test(id)
      ? [
          {
            id: `t${id}`,
            of: Number(id),
            overlay: true,
            kind: 'title',
            duration: 2,
            chapter: `old ${id}`,
            title: `old ${id}`,
            custom: [id],
            header: scene.header,
            audio: null,
          },
          scene,
        ]
      : [scene];
  });
  writeFileSync(join(root, 'scenes.json'), JSON.stringify(scenes, null, 2) + '\n');
  // Only pilot source exists. Other storyboard text intentionally differs from active data.
  const putSource = (id: string, value = alignment(blockText(id))) => {
    writeFileSync(join(source, `block-${id}.mp3`), `new mp3 ${id}`);
    writeFileSync(
      join(source, `block-${id}.alignment.json`),
      JSON.stringify(value, null, 1) + '\n',
    );
  };
  putSource('5');
  return {
    directory,
    root,
    active,
    source,
    blocks,
    blockText,
    scenes,
    putSource,
    options: { root, selectedIds: ['5'], probe: () => 3.01 },
  };
};

(test as Test)(
  'pilot 5 preserves every unselected MP3/JSON/JS byte and all unrelated scene metadata',
  (t) => {
    const f = fixture(t),
      before = snapshot(f.active);
    const result = buildVo(f.options);
    for (const [name, bytes] of Object.entries(before))
      if (!/^scene-(5|05)\./.test(name)) assert.equal(snapshot(f.active)[name], bytes, name);
    for (const [i, row] of f.scenes.entries()) {
      const expected = structuredClone(row);
      if (String(expected.n) === '5') {
        expected.duration = 5.3;
        expected.audioDuration = 3.01;
      }
      if (String(expected.n) === '5' || expected.id === 't5') {
        expected.chapter = CH[5];
        expected.title = CH[5];
      }
      assert.deepEqual(result.scenes[i], expected);
    }
    assert.equal(readFileSync(join(f.active, 'scene-5.mp3'), 'utf8'), 'new mp3 5');
    assert.deepEqual(
      readFileSync(join(f.active, 'scene-5.alignment.json')),
      readFileSync(join(f.source, 'block-5.alignment.json')),
    );
    const context = { window: {} as { ALIGN?: { '05': ReturnType<typeof alignment> } } };
    runInNewContext(readFileSync(join(f.active, 'scene-05.alignment.js'), 'utf8'), context);
    const align = context.window.ALIGN;
    assert(align !== undefined);
    assert.equal(align['05'].characters.join(''), f.blockText('5'));
  },
);

(test as Test)('planning preflights without writes and ffprobe may dominate alignment', (t) => {
  const f = fixture(t),
    before = snapshot(f.directory),
    probed: string[] = [];
  const plan = planBuildVo({
    ...f.options,
    probe: (path) => {
      probed.push(path);
      return 4.234;
    },
  });
  const [firstUpdate] = plan.updates;
  assert(firstUpdate !== undefined);
  assert.equal(firstUpdate.duration, 6.3);
  assert.equal(firstUpdate.audioDuration, 4.23);
  assert.deepEqual(probed, [join(f.source, 'block-5.mp3')]);
  assert.deepEqual(snapshot(f.directory), before);
});

for (const selectedIds of [undefined, '', [], 'all', '5,5', '0b,0б', '99', '5,', ' 5', [5]]) {
  (test as Test)(`invalid selection ${JSON.stringify(selectedIds)} fails before writes`, (t) => {
    const f = fixture(t),
      before = snapshot(f.directory);
    assert.throws(() => {
      (buildVo as InvalidBuild)({ ...f.options, selectedIds });
    });
    assert.deepEqual(snapshot(f.directory), before);
  });
}

for (const fault of [
  'missing source',
  'missing audio',
  'missing storyboard',
  'wrong text',
  'unequal arrays',
  'negative',
  'nonfinite',
  'backward',
  'empty mp3',
  'missing scene',
  'duplicate scene',
  'bad audio path',
  'bad probe',
]) {
  (test as Test)(
    `${fault} in later selected block leaves earlier selected block and all files untouched`,
    (t) => {
      const f = fixture(t);
      if (!['missing source', 'missing audio'].includes(fault)) f.putSource('6');
      if (fault === 'missing audio')
        writeFileSync(
          join(f.source, 'block-6.alignment.json'),
          JSON.stringify(alignment(f.blockText('6'))),
        );
      if (fault === 'missing storyboard')
        writeFileSync(join(f.directory, 'storyboard.md'), `**5. Блок** ${f.blockText('5')}\n`);
      if (['wrong text', 'unequal arrays', 'negative', 'nonfinite', 'backward'].includes(fault)) {
        const value: {
          characters: string[];
          character_start_times_seconds: number[];
          character_end_times_seconds: (number | null)[];
        } = alignment(f.blockText('6'));
        if (fault === 'wrong text') value.characters[0] = 'X';
        if (fault === 'unequal arrays') value.character_end_times_seconds.pop();
        if (fault === 'negative') value.character_start_times_seconds[0] = -1;
        if (fault === 'nonfinite') value.character_end_times_seconds[0] = null;
        if (fault === 'backward') value.character_start_times_seconds[2] = 0;
        writeFileSync(join(f.source, 'block-6.alignment.json'), JSON.stringify(value));
      }
      if (fault === 'empty mp3') writeFileSync(join(f.source, 'block-6.mp3'), '');
      let scenes = structuredClone(f.scenes);
      if (fault === 'missing scene') scenes = scenes.filter((scene) => String(scene.n) !== '6');
      if (fault === 'duplicate scene' || fault === 'bad audio path') {
        const [scene6] = scenes.filter((scene) => String(scene.n) === '6');
        assert(scene6 !== undefined, 'фикстура: нет сцены 6');
        if (fault === 'duplicate scene') scenes.push(scene6);
        else scene6.audio = 'elsewhere.mp3';
      }
      writeFileSync(join(f.root, 'scenes.json'), JSON.stringify(scenes));
      const before = snapshot(f.directory);
      assert.throws(() =>
        buildVo({
          ...f.options,
          selectedIds: '5,6',
          probe: (path) => (fault === 'bad probe' && path.endsWith('6.mp3') ? NaN : 3.01),
        }),
      );
      assert.deepEqual(snapshot(f.directory), before);
    },
  );
}

(test as Test)('selected 0b,2,3,5,6 use per-scene tails without reconstructing metadata', (t) => {
  const f = fixture(t),
    ids = ['0b', '2', '3', '5', '6'];
  ids.forEach((id) => {
    f.putSource(id, alignment(f.blockText(id), 3.21));
  });
  const plan = buildVo({ ...f.options, selectedIds: ids });
  assert.deepEqual(
    plan.updates.map(({ id, duration }) => [id, duration]),
    [
      ['0b', 4.8],
      ['2', 4.9],
      ['3', 5.3],
      ['5', 5.3],
      ['6', 6.3],
    ],
  );
});

(test as Test)('duration guard rejects non-finite, zero, negative measurements', () => {
  for (const value of [NaN, Infinity, -1, 0, '4']) {
    assert.throws(() => {
      (sceneDuration as InvalidDuration)(value, 3, '5');
    });
    assert.throws(() => {
      (sceneDuration as InvalidDuration)(3, value, '5');
    });
  }
});

(test as Test)('CLI requires selection and accepts explicit staging root', (t) => {
  const f = fixture(t);
  assert.deepEqual(parseArgs(['--root', f.root, '5']), { root: f.root, selectedIds: '5' });
  assert.deepEqual(parseArgs(['5', '--root', f.root]), { root: f.root, selectedIds: '5' });
  for (const args of [
    [],
    ['--root', f.root],
    ['--root'],
    ['5', '6'],
    ['--root', f.root, '--root', f.root, '5'],
    ['--unknown', '5'],
  ])
    assert.throws(() => parseArgs(args));
  const before = snapshot(f.directory);
  const result = spawnSync(process.execPath, [script, '--root', f.root], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.deepEqual(snapshot(f.directory), before);
});

(test as Test)('staging CLI probes a real repo-local MP3 without touching canonical film', (t) => {
  const f = fixture(t);
  f.putSource('5', alignment(f.blockText('5'), 0.2));
  const input = join(f.source, 'block-5.mp3');
  const encoded = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=48000:cl=mono',
      '-t',
      '0.4',
      '-c:a',
      'libmp3lame',
      input,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(encoded.status, 0, encoded.stderr);
  const probe = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', input],
    { encoding: 'utf8' },
  );
  assert.equal(probe.status, 0, probe.stderr);
  const measured = Number(probe.stdout.trim());
  assert.ok(measured > 0.2);
  const before = snapshot(f.active);
  const built = spawnSync(process.execPath, [script, '--root', f.root, '5'], { encoding: 'utf8' });
  assert.equal(built.status, 0, built.stderr);
  const scene = JSON.parse(readFileSync(join(f.root, 'scenes.json'), 'utf8')).find(
    (entry: Scene) => String(entry.n) === '5',
  );
  assert(scene !== undefined, 'scenes.json: не найдена сцена 5 после сборки');
  assert.equal(scene.duration, Math.ceil((measured + 2) * 10) / 10);
  assert.equal(scene.audioDuration, Number(measured.toFixed(2)));
  for (const [name, bytes] of Object.entries(before))
    if (!/^scene-(5|05)\./.test(name)) assert.equal(snapshot(f.active)[name], bytes, name);
});

(test as Test)(
  'explicit pilot reading hold extends 34.9 to 37 without changing audioDuration or metadata',
  (t) => {
    const f = fixture(t);
    f.putSource('5', alignment(f.blockText('5'), 32.8637));
    const before = snapshot(f.active);
    const plan = buildVo({
      ...f.options,
      probe: () => 32.8,
      minDurations: { 5: 37 },
      holdReason: 'Final card: 5 seconds after reveal',
    });
    const [update] = plan.updates;
    assert(update !== undefined);
    const [scene5] = plan.scenes.filter((scene) => scene.n === 5);
    assert(scene5 !== undefined);
    assert.equal(update.formulaDuration, 34.9);
    assert.equal(update.duration, 37);
    assert.deepEqual(update.readingHold, {
      minimum: 37,
      reason: 'Final card: 5 seconds after reveal',
    });
    assert.equal(scene5.audioDuration, 32.8);
    for (const [name, bytes] of Object.entries(before))
      if (!/^scene-(5|05)\./.test(name)) assert.equal(snapshot(f.active)[name], bytes);
  },
);

for (const [minDurations, holdReason] of [
  [{ 5: 5.2 }, 'too short'],
  [{ 5: Infinity }, 'invalid'],
  [{ 5: NaN }, 'invalid'],
  [{ 5: 0 }, 'invalid'],
  [{ 5: '37' }, 'invalid'],
  [{ 6: 37 }, 'unselected'],
  [{ 99: 37 }, 'unknown'],
  [{ 5: 37 }, undefined],
  [{ 5: 37 }, ' '],
  [{}, 'unused reason'],
  [null, 'invalid'],
] satisfies [Record<string, number | string> | null, string | undefined][]) {
  (test as Test)(
    `invalid reading hold ${JSON.stringify(minDurations)} / ${String(holdReason)} fails before writes`,
    (t) => {
      const f = fixture(t),
        before = snapshot(f.directory);
      assert.throws(() => {
        (buildVo as InvalidBuild)({ ...f.options, minDurations, holdReason });
      });
      assert.deepEqual(snapshot(f.directory), before);
    },
  );
}

(test as Test)(
  'reading-hold CLI is explicit, selected-only and rejects duplicate or malformed options',
  (t) => {
    const f = fixture(t);
    const options = parseArgs([
      '--root',
      f.root,
      '5',
      '--min-duration',
      '5=37',
      '--hold-reason',
      'Final card ≥5s',
    ]);
    assert.deepEqual(options, {
      root: f.root,
      selectedIds: '5',
      minDurations: { 5: 37 },
      holdReason: 'Final card ≥5s',
    });
    for (const extras of [
      ['--min-duration', '5=37'],
      ['--min-duration', '6=37', '--hold-reason', 'unselected'],
      ['--min-duration', '5=NaN', '--hold-reason', 'bad'],
      ['--min-duration', '5=37', '--min-duration', '5=38', '--hold-reason', 'duplicate'],
      ['--min-duration', '5=-1', '--hold-reason', 'bad'],
      ['--hold-reason', 'unused'],
    ])
      assert.throws(() => parseArgs(['5', ...extras]));
    const plan = planBuildVo({
      ...f.options,
      minDurations: { 5: 5.31 },
      holdReason: 'Round up reading deadline',
    });
    const [update] = plan.updates;
    assert(update !== undefined);
    assert.equal(update.duration, 5.4);
  },
);

(test as Test)(
  'invalid reading hold in later selected block prevalidates before any writes',
  (t) => {
    const f = fixture(t);
    f.putSource('6');
    const before = snapshot(f.directory);
    assert.throws(() =>
      buildVo({
        ...f.options,
        selectedIds: '5,6',
        minDurations: { 5: 37, 6: 1 },
        holdReason: 'reading',
      }),
    );
    assert.deepEqual(snapshot(f.directory), before);
  },
);

(test as Test)('import has no producer side effects even with --selftest in argv', (t) => {
  const f = fixture(t),
    before = snapshot(f.directory);
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `process.argv[2] = '--selftest'; await import(${JSON.stringify(new URL('./build-vo.ts', import.meta.url).href)});`,
    ],
    { cwd: f.root, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.deepEqual(snapshot(f.directory), before);
});
