// The full check runs as named parts in two lanes. These tests keep the split honest: the parts
// hold every step of the full check, each step and each test file in exactly one part, and the
// lanes share no build directory, temporary directory or port.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';

import { fullParts, fullSteps } from '../../.lefthook/pre-push/local-checks.ts';
import manifest from '../../package.json' with { type: 'json' };
import { PART_MIN_EXECUTED, TEST_PARTS } from './coverage-parts.ts';

const root = resolve(import.meta.dirname, '../..');
const scripts = manifest.scripts as Record<string, string>;
const parts = fullParts(undefined);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const label = (argv: readonly string[]): string => argv.join(' ');
const stepLabels = (part: (typeof parts)[number]): string[] =>
  part.steps.map((step) => label(step.argv));

await test('the full check is six named parts, and every part is an npm script of its own', () => {
  const names = parts.map((part) => part.name);
  assert.deepEqual(names, ['tests-1', 'tests-2', 'tests-3', 'coverage', 'stages', 'site']);
  for (const name of names) {
    assert.equal(scripts[`check:full:${name}`], `node scripts/gates/check-full.ts ${name}`, name);
  }
});

await test('.full-parts.json in the root names exactly the commands that run', async () => {
  const file: unknown = JSON.parse(await readFile(join(root, '.full-parts.json'), 'utf8'));
  assert.ok(isRecord(file), '.full-parts.json: needs an object');
  assert.equal(file.whole, 'npm run check:full', 'the whole command');
  const partsFile = file.parts;
  assert.ok(isRecord(partsFile), '.full-parts.json: parts needs an object');
  const names = parts.map((part) => part.name).sort();
  assert.deepEqual(Object.keys(partsFile).sort(), names, 'the parts listed are the parts that run');
  for (const name of names) {
    // The command in the file is the command a person or a dispatcher types for that part.
    assert.equal(partsFile[name], `npm run check:full:${name}`, name);
    assert.ok(scripts[`check:full:${name}`], `npm run ${name} must exist`);
  }
});

await test('the parts hold every full-check step, in part order, each step exactly once', () => {
  assert.deepEqual(
    fullSteps(undefined).map((step) => label(step.argv)),
    parts.flatMap(stepLabels),
  );
  const every = parts.flatMap(stepLabels);
  assert.equal(new Set(every).size, every.length, 'a check would run in two parts at once');
  assert.deepEqual(every.slice().sort(), [
    'gitleaks dir --no-banner --redact dist',
    'node scripts/gates/published/check-published-site.ts dist/site .',
    'npm run build:site',
    'npm run check:stages',
    'npm run lang:check',
    'npm run standards:verify',
    'npm run test:coverage:report',
    'npm run test:part 1',
    'npm run test:part 2',
    'npm run test:part 3',
    'npm run test:stages',
  ]);
});

await test('the build and the checks of its output belong to one part', () => {
  // A part that read another part's dist/ could run before the site exists.
  const owners = (needle: string): string[] =>
    parts
      .filter((part) => stepLabels(part).some((line) => line.includes(needle)))
      .map((part) => part.name);
  const builders = owners('npm run build:site');
  assert.equal(builders.length, 1, 'build:site runs in exactly one part');
  assert.deepEqual(
    owners('check-published-site.ts'),
    builders,
    'the published check waits in the build part',
  );
  assert.deepEqual(owners('gitleaks dir'), builders, 'the artifact scan waits in the build part');
});

/** Files under the repository root that a shell pattern with `*` and `**` matches, as `a/b.ts`. */
function expand(pattern: string): string[] {
  const segments = pattern.split('/');
  const matcher = (segment: string): RegExp =>
    new RegExp(`^${segment.replace(/[.+^${}()|[\]\\]/gu, '\\$&').replace(/\*/gu, '[^/]*')}$`, 'u');
  const walk = (dir: string[], index: number): string[] => {
    const segment = segments[index];
    if (segment === undefined) return [];
    const entries = readdirSync(join(root, ...dir), { withFileTypes: true });
    if (index === segments.length - 1) {
      const file = matcher(segment);
      return entries
        .filter((entry) => entry.isFile() && file.test(entry.name))
        .map((entry) => [...dir, entry.name].join('/'));
    }
    if (segment === '**') {
      return [
        ...(dir.length === 0 ? [] : walk(dir, index + 1)),
        ...entries.flatMap((entry) =>
          entry.isDirectory() ? walk([...dir, entry.name], index) : [],
        ),
      ];
    }
    return entries
      .filter((entry) => entry.isDirectory() && entry.name === segment)
      .flatMap((entry) => walk([...dir, entry.name], index + 1));
  };
  return walk([], 0);
}

const isTestFile = (name: string): boolean => /\.test\.[a-z]+$/u.test(name);

/** The test globs a test-suite script lists: whitespace-separated tokens with `.test.` in them. */
const suiteGlobs = (command: string): string[] =>
  command
    .split(' ')
    .map((token) => token.replaceAll('"', ''))
    .filter((token) => token.includes('.test.'));

/** The stage kits are `(cd <dir> && …)` groups: named test files under the dir, or their npm suite. */
const stageEntries = (command: string): string[] =>
  (command.split('; ').at(-1) ?? '')
    .split(') && (')
    .map((segment) => segment.replaceAll('(', '').replaceAll(')', ''))
    .flatMap((segment) => {
      const cd = segment.split(' && ')[0]?.split(' ') ?? [];
      const dir = cd[1];
      if (cd[0] !== 'cd' || !dir) return [];
      const named = segment.split(' ').filter(isTestFile);
      return named.length > 0
        ? named.map((file) => `${dir}/${file}`)
        : [`${dir}: npm run test:unit`];
    });

const partRunning = (script: string): string | undefined =>
  parts.find((part) => stepLabels(part).includes(`npm run ${script}`))?.name;

await test('coverage follows every tests part in one lane, and the floors keep the old minimum', () => {
  const lane = parts.filter((part) => part.lane === 'tests').map((part) => part.name);
  assert.deepEqual(lane, ['tests-1', 'tests-2', 'tests-3', 'coverage']);
  assert.ok(PART_MIN_EXECUTED * TEST_PARTS >= 1100, 'the parts together run at least 1100 tests');
});

await test('every test of the full check runs in exactly one part', () => {
  for (let part = 1; part <= TEST_PARTS; part += 1) {
    assert.equal(partRunning(`test:part ${String(part)}`), `tests-${String(part)}`);
  }
  assert.equal(partRunning('test:stages'), 'stages');
  // The parts, npm test and test:coverage share this one list; coverage-parts.test.ts proves the deal.
  const suite = scripts['test:suite'] ?? '';
  assert.match(
    suite,
    / --test \$\{TEST_SHARD:\+--test-shard=\$TEST_SHARD\} /u,
    'the shard of a part',
  );
  for (const name of ['test', 'test:coverage']) {
    assert.ok(scripts[name]?.endsWith(' npm run test:suite'), name);
  }

  const suiteFiles = suiteGlobs(suite).flatMap(expand);
  assert.equal(new Set(suiteFiles).size, suiteFiles.length, 'two globs find one test file');
  assert.ok(
    suiteFiles.length > 200,
    `expanded globs found only ${String(suiteFiles.length)} files`,
  );
  // The globs miss nothing: every test file under the fully globbed trees is in the list.
  const walked = ['scripts', 'standards/sdlc-analysis-standard/checks'].flatMap((dir) => {
    const under = (path: string): string[] =>
      readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
        const child = join(path, entry.name);
        if (entry.isDirectory()) return under(child);
        return isTestFile(entry.name) ? [child.slice(`${root}/`.length)] : [];
      });
    return under(join(root, dir));
  });
  assert.deepEqual(
    walked.filter((file) => !suiteFiles.includes(file)),
    [],
    'a test file on disk would run in no part',
  );

  const entries = stageEntries(scripts['test:stages'] ?? '');
  const kitFiles = entries.filter((entry) => entry.endsWith('.ts'));
  assert.ok(kitFiles.length > 10, `stage kits listed only ${String(kitFiles.length)} test files`);
  assert.equal(
    entries.filter((entry) => entry.endsWith(': npm run test:unit')).length,
    2,
    'the two kits with a package of their own run their npm test suite in the same part',
  );
  assert.deepEqual(
    kitFiles.filter((file) => suiteFiles.includes(file)),
    [],
    'a test file would run in two parts at once',
  );
});

await test('every local stage group uses the test-run reporter and its own measured floor', () => {
  const command = scripts['test:stages'] ?? '';
  assert.match(command, /pathToFileURL\("scripts\/gates\/test-run-reporter\.ts"\)\.href/u);
  const groups = (command.split('; ').at(-1) ?? '').split(') && (');
  assert.deepEqual(
    groups.map((group) => /TEST_MIN_EXECUTED=(\d+)/u.exec(group)?.[1]),
    ['24', '30', '23', '27', '23', '52'],
  );
});

await test('the requirements kit checks the provenance of imported planning in the full run', () => {
  assert.ok(
    stageEntries(scripts['test:stages'] ?? '').includes(
      'stages/stage-4-requirements/tests/course/planning-provenance.test.ts',
    ),
  );
});
