import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { fullSteps, gateSteps } from '../../.lefthook/pre-push/local-checks.ts';
import { asCommandResult } from '../lib/command-test-support.ts';

import manifest from '../../package.json' with { type: 'json' };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const collectRuns = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(collectRuns);
  if (!isRecord(value)) return [];
  const own = typeof value.run === 'string' ? [value.run] : [];
  return [...own, ...Object.values(value).flatMap(collectRuns)];
};

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '../..');
const cruiser = join(root, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs');
const config = join(root, '.dependency-cruiser.ts');

const clean = {
  'scripts/a.ts': "import { b } from './b.ts';\nexport const a = b;\n",
  'scripts/b.ts': 'export const b = 1;\n',
  'docs/pages/page.ts':
    "import type { T } from '../../scripts/types.ts';\nexport const x: T = 1;\n",
  'scripts/types.ts': 'export type T = number;\n',
};

/** Cruises a synthetic project with the repository's own rules and reports the exit status. */
async function cruise(files: Record<string, string>) {
  // One folder deeper than the temporary one, so that a case can add a neighbouring folder («../»).
  const parent = await mkdtemp(join(tmpdir(), 'boundaries-gate-'));
  const project = join(parent, 'project');
  try {
    const all = {
      'tsconfig.pages.json':
        '{"compilerOptions":{"allowImportingTsExtensions":true,"noEmit":true}}',
      ...files,
    };
    for (const [name, text] of Object.entries(all)) {
      await mkdir(dirname(join(project, name)), { recursive: true });
      await writeFile(join(project, name), text);
    }
    return await asCommandResult(
      run('node', [cruiser, '--config', config, 'scripts', 'docs/pages', '--output-type', 'err'], {
        cwd: project,
        timeout: 60_000,
      }),
    );
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

await test('the boundaries gate is the repository dependency-cruiser configuration', () => {
  assert.equal(
    manifest.scripts.layers,
    'depcruise --config .dependency-cruiser.ts scripts docs/pages standards',
  );
});

await test('the boundaries gate accepts a layered project with type-only browser imports', async () => {
  const result = await cruise(clean);
  assert.equal(result.status, 0, result.output);
});

await test('the boundaries gate rejects cycles, runtime script imports from browser code, and production code importing tests', async () => {
  const cases: [string, Record<string, string>][] = [
    [
      'no-circular',
      { ...clean, 'scripts/b.ts': "import { a } from './a.ts';\nexport const b = a;\n" },
    ],
    [
      'no-circular',
      {
        ...clean,
        'scripts/a.ts': "import type { B } from './b.ts';\nexport interface A { b: B }\n",
        'scripts/b.ts': "import type { A } from './a.ts';\nexport interface B { a: A }\n",
      },
    ],
    [
      'browser-code-not-to-node-scripts',
      {
        ...clean,
        'docs/pages/page.ts': "import { b } from '../../scripts/b.ts';\nexport const x = b;\n",
      },
    ],
    [
      'not-to-test-from-production',
      {
        ...clean,
        'scripts/b.test.ts': 'export const t = 1;\n',
        'scripts/a.ts': "import { t } from './b.test.ts';\nexport const a = t;\n",
      },
    ],
    [
      'not-to-private-or-generated',
      {
        ...clean,
        'dist/out.ts': 'export const o = 1;\n',
        'scripts/a.ts': "import { o } from '../dist/out.ts';\nexport const a = o;\n",
      },
    ],
    [
      'not-to-private-or-generated',
      {
        ...clean,
        '../private-site/names.ts': 'export const o = 1;\n',
        'scripts/a.ts': "import { o } from '../../private-site/names.ts';\nexport const a = o;\n",
      },
    ],
    [
      'browser-code-not-to-node-core',
      {
        ...clean,
        'docs/pages/page.ts':
          "import { readFileSync } from 'node:fs';\nexport const x = readFileSync;\n",
      },
    ],
    [
      'not-to-unresolvable',
      {
        ...clean,
        'scripts/a.ts': "import { missing } from './missing.ts';\nexport const a = missing;\n",
      },
    ],
  ];
  for (const [rule, files] of cases) {
    const result = await cruise(files);
    assert.notEqual(result.status, 0, `${rule}: ${result.output}`);
    assert.match(result.output, new RegExp(rule, 'u'), `${rule}: ${result.output}`);
  }
});

const layerExceptions = {
  ...clean,
  'scripts/lib/edition-file.ts':
    "import { isRussianEdition } from '../i18n/edition/hooks.ts';\nimport { localizedFile } from '../i18n/edition/source.ts';\nexport const editionFile = (path: string): string => (isRussianEdition(path) ? localizedFile(path) : path);\n",
  'scripts/i18n/edition/hooks.ts':
    'export const isRussianEdition = (_path: string): boolean => false;\n',
  'scripts/i18n/edition/source.ts':
    'export const localizedFile = (path: string): string => path;\n',
  'scripts/lib/browser-test-support.ts':
    "import { buildLearningSite } from '../site/build/build-learning-pages.ts';\nimport { serve } from '../site/build/preview-pages.ts';\nimport { findChrome } from './find-chrome.ts';\nexport const start = () => ({ buildLearningSite, serve, findChrome });\n",
  'scripts/lib/find-chrome.ts': "export const findChrome = (): string => 'chrome';\n",
  'scripts/site/build/build-learning-pages.ts':
    'export const buildLearningSite = (): void => {};\n',
  'scripts/site/build/preview-pages.ts': 'export const serve = (): void => {};\n',
  'scripts/video/sound/voice-synthesis-test-support.ts':
    "import { materializeShared } from '../captions/video-captions-generators.test/shared-films.ts';\nexport const shared = materializeShared;\n",
  'scripts/video/captions/video-captions-generators.test/shared-films.ts':
    'export const materializeShared = (): void => {};\n',
};

await test('the boundaries gate allows only the exact layer import exceptions', async () => {
  const allowed = await cruise(layerExceptions);
  assert.equal(allowed.status, 0, allowed.output);
  const cases: [string, RegExp, Record<string, string>][] = [
    [
      'lib-lowest',
      /lib-lowest/u,
      {
        ...layerExceptions,
        'scripts/lib/edition-file.ts':
          "import { serve } from '../site/build/preview-pages.ts';\nexport const editionFile = serve;\n",
      },
    ],
    [
      'code-without-tests',
      /code-without-tests/u,
      {
        ...layerExceptions,
        'scripts/video/sound/voice-synthesis-test-support.ts':
          "import { other } from '../captions/video-captions-generators.test/other.ts';\nexport const shared = other;\n",
        'scripts/video/captions/video-captions-generators.test/other.ts':
          'export const other = (): void => {};\n',
      },
    ],
  ];
  for (const [rule, pattern, files] of cases) {
    const result = await cruise(files);
    assert.notEqual(result.status, 0, `${rule}: ${result.output}`);
    assert.match(result.output, pattern, `${rule}: ${result.output}`);
  }
});

const gate = gateSteps('origin', 'remote.git').map((step) => step.argv.join(' '));

await test('pre-push keeps every project check and the fast gates', async () => {
  const config: unknown = parse(await readFile(join(root, 'lefthook.yml'), 'utf8'));
  assert.ok(isRecord(config));
  const runs = collectRuns(config['pre-push']);
  for (const script of [
    'format',
    'layers',
    'ls-lint',
    'unused',
    'copies',
    'spell',
    'standards:verify',
    'media:fetch',
    'video:prepare',
    'lint',
    'typecheck',
  ]) {
    assert.ok(
      runs.some((run) => run.includes(`node --run ${script}`)),
      script,
    );
  }
  assert.ok(
    collectRuns(config['pre-commit']).includes(
      'node --run media:fetch && node --run video:prepare && node --run typecheck',
    ),
    'the commit typecheck gets the images and the generated files first',
  );
  assert.equal(
    runs.filter((run) => run.includes('node --run ls-lint')).length,
    1,
    'ls-lint runs once before push',
  );
  assert.ok(!manifest.scripts.lint.includes('ls-lint'), 'lint does not repeat ls-lint');
  const names = ['audit:high', 'spec:check', 'test:fast'];
  for (const name of names) assert.ok(gate.includes(`npm run ${name}`), name);
  assert.ok(gate.includes('node scripts/gates/check-published-site.ts --sources-only .'));
  const full = fullSteps(undefined).map((step) => step.argv.join(' '));
  for (const name of [
    'build:site',
    'test:coverage',
    'mutation:credit',
    'mutation:guard',
    'mutation:course-map',
  ]) {
    assert.ok(!gate.includes(`npm run ${name}`), name);
    assert.ok(full.includes(`npm run ${name}`), name);
  }
});

await test('the coverage gate counts an unloaded production file as uncovered and fails below the floor', async () => {
  const c8 = join(root, 'node_modules/c8/bin/c8.js');
  const coverageConfig = join(root, '.c8rc.json');
  const project = await mkdtemp(join(tmpdir(), 'coverage-gate-'));
  try {
    const files: Record<string, string> = {
      'package.json': '{"type":"module"}',
      'scripts/loaded.ts': 'export const double = (n: number) => n * 2;\n',
      'scripts/loaded.test.ts':
        "import assert from 'node:assert/strict';\nimport test from 'node:test';\nimport { double } from './loaded.ts';\ntest('double', () => assert.equal(double(2), 4));\n",
    };
    const write = async () => {
      for (const [name, text] of Object.entries(files)) {
        await mkdir(dirname(join(project, name)), { recursive: true });
        await writeFile(join(project, name), text);
      }
    };
    const gate = () =>
      run('node', [c8, '--config', coverageConfig, 'node', '--test', 'scripts/loaded.test.ts'], {
        cwd: project,
        // Clean env: the outer runner's NODE_TEST_CONTEXT/NODE_V8_COVERAGE must not leak into the inner run.
        env: { PATH: process.env.PATH, HOME: project },
        timeout: 60_000,
      }).then(
        () => 0,
        (error: { code?: number }) => error.code ?? 1,
      );
    await write();
    assert.equal(await gate(), 0, 'a fully covered project passes the floor');
    files['scripts/unloaded.ts'] =
      Array.from({ length: 40 }, (_, i) => `export const f${i} = () => ${i};`).join('\n') + '\n';
    await write();
    assert.notEqual(
      await gate(),
      0,
      'an unloaded production file must pull coverage below the floor',
    );
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
