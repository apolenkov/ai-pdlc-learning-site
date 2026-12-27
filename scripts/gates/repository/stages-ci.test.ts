import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { test } from 'node:test';

import { parse } from 'yaml';

import { STAGE_CHECKS } from '../check-stages.ts';

// The workflow that checks the folders under stages/: one matrix entry per folder with a package.json.
const WORKFLOW = '.github/workflows/stages.yml';
const ROOT = new URL('../../..', import.meta.url).pathname;

const record = (value: unknown, what: string): Record<string, unknown> => {
  assert.ok(typeof value === 'object' && value !== null && !Array.isArray(value), what);
  return Object.fromEntries(Object.entries(value));
};
const list = (value: unknown, what: string): unknown[] => {
  assert.ok(Array.isArray(value), what);
  return value;
};
const text = (value: unknown, what: string): string => {
  assert.ok(typeof value === 'string', what);
  return value;
};

const workflow = record(parse(readFileSync(`${ROOT}${WORKFLOW}`, 'utf8')), 'workflow');
const job = record(record(workflow.jobs, 'jobs').stage, 'job');
const entries = list(
  record(record(job.strategy, 'strategy').matrix, 'matrix').include,
  'include',
).map((entry) => {
  const fields = record(entry, 'entry');
  return {
    stage: text(fields.stage, 'stage'),
    commands: text(fields.commands, 'commands'),
    nodeVersionFile: text(fields['node-version-file'], 'node-version-file'),
    minTests: fields['min-tests'],
    minBrowserTests: fields['min-browser-tests'],
  };
});

await test('every matrix entry sets the least number of tests its runs must execute', () => {
  for (const { stage, minTests } of entries) assert.ok(Number(minTests) > 0, stage);
});

await test('the full check runs the same command of every kit with the same least number of tests', () => {
  assert.deepEqual(
    STAGE_CHECKS.map(({ stage, minTests }) => [stage, minTests]).sort(),
    entries.map(({ stage, minTests }) => [stage, minTests]).sort(),
  );
  for (const { stage, packageDir, script } of STAGE_CHECKS) {
    const command = script === 'test' ? 'npm test' : `npm run ${script}`;
    const line = packageDir === '.' ? command : `${command} --prefix ${packageDir}`;
    const entry = entries.find((candidate) => candidate.stage === stage);
    assert.ok(entry?.commands.split('\n').includes(line), `${stage}: ${line}`);
  }
});

const tracked = (pattern: string): string[] => {
  const listed = spawnSync('git', ['ls-files', '-z', '--', pattern], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(listed.status, 0, listed.stderr);
  return listed.stdout.split('\0').filter(Boolean);
};

await test('every folder under stages/ with a package.json has a matrix entry that runs in it', () => {
  const covered = new Set(entries.map((entry) => entry.stage));
  for (const manifest of tracked('stages/**/package.json')) {
    const [, stage = ''] = manifest.split('/');
    assert.ok(covered.has(stage), `${manifest}: no entry for ${stage} in ${WORKFLOW}`);
    // A manifest below the folder root is installed and run by its own prefix.
    const inner = dirname(manifest).replace(`stages/${stage}`, '').replace(/^\//u, '');
    const entry = entries.find((candidate) => candidate.stage === stage);
    assert.ok(entry);
    if (inner) assert.match(entry.commands, new RegExp(`--prefix ${inner}\\b`, 'u'), manifest);
  }
});

await test('every matrix entry names a folder and a Node version file that exist', () => {
  assert.ok(entries.length > 0);
  for (const entry of entries) {
    assert.ok(existsSync(`${ROOT}stages/${entry.stage}`), entry.stage);
    assert.ok(existsSync(`${ROOT}${entry.nodeVersionFile}`), entry.nodeVersionFile);
    assert.ok(entry.commands.trim().length > 0, entry.stage);
  }
});

await test('actions are pinned to a full commit SHA and the token only reads', () => {
  assert.deepEqual(record(workflow.permissions, 'permissions'), { contents: 'read' });
  const used = list(job.steps, 'steps').flatMap((step) => {
    const action = record(step, 'step').uses;
    return typeof action === 'string' ? [action] : [];
  });
  assert.ok(used.length >= 2);
  for (const action of used) assert.match(action, /@[0-9a-f]{40}$/u, action);
});

await test('the two stage browser suites have their own result gate', () => {
  assert.deepEqual(
    entries
      .filter((entry) => entry.minBrowserTests !== undefined)
      .map(({ stage, minBrowserTests }) => [stage, minBrowserTests]),
    [
      ['stage-3', 1],
      ['stage-4-code', 1],
    ],
  );
  const step = list(job.steps, 'steps')
    .map((item) => record(item, 'step'))
    .find((item) => item.name === 'Browser tests of the folder');
  assert.ok(step);
  const env = record(step.env, 'browser test env');
  assert.equal(env.MIN_BROWSER_TESTS, '$' + '{{ matrix.min-browser-tests }}');
  assert.equal(
    env.PLAYWRIGHT_JSON_OUTPUT_FILE,
    '$' + '{{ runner.temp }}/stage-browser-results.json',
  );
  const run = text(step.run, 'browser test run');
  assert.match(run, /npm run test:e2e -- --reporter=json\n/u);
  assert.match(
    run,
    /playwright-report\.ts" "\$PLAYWRIGHT_JSON_OUTPUT_FILE" "\$MIN_BROWSER_TESTS"/u,
  );
  assert.ok(entries.every(({ commands }) => !commands.includes('npm run test:e2e')));
});
