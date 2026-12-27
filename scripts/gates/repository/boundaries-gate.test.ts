import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

import { parse } from 'yaml';

import { fullSteps, gateSteps, mutationSteps } from '../../../.lefthook/pre-push/local-checks.ts';
import manifest from '../../../package.json' with { type: 'json' };
import { asCommandResult } from '../../lib/command-test-support.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const collectRuns = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(collectRuns);
  if (!isRecord(value)) return [];
  const own = typeof value.run === 'string' ? [value.run] : [];
  return [...own, ...Object.values(value).flatMap(collectRuns)];
};

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '../../..');
const cruiser = join(root, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs');
const config = join(root, '.dependency-cruiser.ts');

const clean = {
  'scripts/a.ts': "import { b } from './b.ts';\nexport const a = b;\n",
  'scripts/b.ts': 'export const b = 1;\n',
  'docs/pages/page.ts':
    "import type { T } from '../../scripts/types.ts';\nexport const x: T = 1;\n",
  'scripts/types.ts': 'export type T = number;\n',
  'video/film.ts': 'export const film = 1;\n',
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
      run(
        'node',
        [cruiser, '--config', config, 'scripts', 'docs/pages', 'video', '--output-type', 'err'],
        {
          cwd: project,
          timeout: 60_000,
        },
      ),
    );
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

await test('the boundaries gate is the repository dependency-cruiser configuration', () => {
  assert.equal(
    manifest.scripts.layers,
    'npm run video:prepare && depcruise --config .dependency-cruiser.ts scripts docs/pages standards video',
  );
  assert.equal(
    manifest.scripts.copies,
    'jscpd --config standards/jscpd.json --format typescript --reporters console scripts docs/pages',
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
      'lib-lowest',
      {
        ...clean,
        'scripts/site/serve.ts': 'export const serve = 1;\n',
        'scripts/lib/a.ts': "import { serve } from '../site/serve.ts';\nexport const a = serve;\n",
      },
    ],
    [
      'code-without-tests',
      {
        ...clean,
        'scripts/films.test/shared.ts': 'export const shared = 1;\n',
        'scripts/a.ts':
          "import { shared } from './films.test/shared.ts';\nexport const a = shared;\n",
      },
    ],
    [
      'not-to-unresolvable',
      {
        ...clean,
        'scripts/a.ts': "import { missing } from './missing.ts';\nexport const a = missing;\n",
      },
    ],
    [
      'not-to-unresolvable',
      {
        ...clean,
        'video/film.ts': "import { missing } from './missing.ts';\nexport const film = missing;\n",
      },
    ],
  ];
  for (const [rule, files] of cases) {
    const result = await cruise(files);
    assert.notEqual(result.status, 0, `${rule}: ${result.output}`);
    assert.match(result.output, new RegExp(rule, 'u'), `${rule}: ${result.output}`);
  }
});

const gate = gateSteps('origin', 'remote.git').map((step) => step.argv.join(' '));

await test('pre-push keeps every project check and the fast gates', async () => {
  const config: unknown = parse(await readFile(join(root, 'lefthook.yml'), 'utf8'));
  assert.ok(isRecord(config));
  assert.equal(manifest.scripts['lang:check'], 'node scripts/gates/repository/lang-check.ts');
  assert.ok(collectRuns(config['pre-commit']).includes('node --run lang:check -- --staged'));
  const push = config['pre-push'];
  assert.ok(isRecord(push) && Array.isArray(push.jobs));
  assert.ok(!push.parallel);
  const jobs = push.jobs.map(collectRuns);
  const layers = jobs.findIndex((job) => job.some((run) => run.includes('node --run layers')));
  assert.ok(layers >= 0);
  assert.equal(jobs[layers]?.length, 1, 'layers prepares video and must run alone');
  assert.ok(jobs.slice(0, layers).every((job) => job.length === 0));
  const runs = collectRuns(push);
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
  assert.match(manifest.scripts.lint, /\{ts,tsx,js,mjs,cjs\}/u, 'lint reads scripts of every kind');
  const names = ['audit:high', 'spec:check', 'test:fast'];
  for (const name of names) assert.ok(gate.includes(`npm run ${name}`), name);
  assert.ok(gate.includes('node scripts/gates/published/check-published-site.ts --sources-only .'));
  const full = fullSteps(undefined).map((step) => step.argv.join(' '));
  for (const name of ['build:site', 'test:coverage:report']) {
    assert.ok(!gate.includes(`npm run ${name}`), name);
    assert.ok(full.includes(`npm run ${name}`), name);
  }
  const mutation = mutationSteps.map((step) => step.argv.join(' '));
  for (const name of ['mutation:credit', 'mutation:guard', 'mutation:course-map']) {
    assert.ok(!gate.includes(`npm run ${name}`), name);
    assert.ok(
      !full.includes(`npm run ${name}`),
      `${name}: mutations run apart from the full check`,
    );
    assert.ok(mutation.includes(`npm run ${name}`), name);
  }
  assert.equal(manifest.scripts['check:mutation'], 'node scripts/gates/check-mutation.ts');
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
      asCommandResult(
        run('node', [c8, '--config', coverageConfig, 'node', '--test', 'scripts/loaded.test.ts'], {
          cwd: project,
          // Clean env: the outer runner's NODE_TEST_CONTEXT/NODE_V8_COVERAGE must not leak into the inner run.
          env: { PATH: process.env.PATH, HOME: project },
          timeout: 60_000,
        }),
      );
    await write();
    const covered = await gate();
    assert.equal(covered.status, 0, `a fully covered project passes the floor: ${covered.output}`);
    files['scripts/unloaded.ts'] =
      Array.from({ length: 40 }, (_, i) => `export const f${i} = () => ${i};`).join('\n') + '\n';
    await write();
    const unloaded = await gate();
    assert.notEqual(
      unloaded.status,
      0,
      `an unloaded production file must pull coverage below the floor: ${unloaded.output}`,
    );
    assert.match(
      unloaded.output,
      /does not meet global threshold/u,
      `the failure must be the coverage threshold, not a crash of the run: ${unloaded.output}`,
    );
    assert.match(
      unloaded.output,
      /\bloaded\.ts\s*\|\s*100\b/u,
      `loaded.ts must stay fully covered; a dead inner node --test reports 0%: ${unloaded.output}`,
    );
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
