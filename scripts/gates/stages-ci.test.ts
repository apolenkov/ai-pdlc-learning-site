import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

// The workflow that checks the folders under stages/: one matrix entry per folder with a package.json.
const WORKFLOW = '.github/workflows/stages.yml';
const ROOT = new URL('../..', import.meta.url).pathname;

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
const job = record(record(workflow['jobs'], 'jobs')['stage'], 'job');
const entries = list(
  record(record(job['strategy'], 'strategy')['matrix'], 'matrix')['include'],
  'include',
).map((entry) => {
  const fields = record(entry, 'entry');
  return {
    stage: text(fields['stage'], 'stage'),
    commands: text(fields['commands'], 'commands'),
    nodeVersionFile: text(fields['node-version-file'], 'node-version-file'),
    minTests: fields['min-tests'],
  };
});

await test('every matrix entry sets the least number of tests its runs must execute', () => {
  for (const { stage, minTests } of entries) assert.ok(Number(minTests) > 0, stage);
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
  assert.deepEqual(record(workflow['permissions'], 'permissions'), { contents: 'read' });
  const used = list(job['steps'], 'steps').flatMap((step) => {
    const action = record(step, 'step')['uses'];
    return typeof action === 'string' ? [action] : [];
  });
  assert.ok(used.length >= 2);
  for (const action of used) assert.match(action, /@[0-9a-f]{40}$/u, action);
});
