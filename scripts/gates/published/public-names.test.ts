import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';

import { isolatedGitEnv } from '../../lib/git-test-env.ts';
import { checkPublicNames, publicNameProblems } from './public-names.ts';

const ROOT = resolve(import.meta.dirname, '../../..');
/* Invented numbers, put together at run time: written out, they would fail the check of this very file. */
const N = 90_001;
const OLD_NAME = ['Custom', 'Dev'].join('');
const SPACED_NAME = ['Custom', 'Dev'].join(' ');
const HOME_PATH = ['', 'Users', 'someone', 'notes.md'].join('/');

await test('tracker numbers are found in capitals, in lower case and inside paths', () => {
  for (const text of [
    `TASK-${N}: only the voice is left`,
    `Task-${N}`,
    `see task-${N}.`,
    `feat/TASK-${N}-menu`,
    `branch-TASK-${N}`,
    `notes/branch-task-${N}.md`,
    `notes/_task-${N}.md`,
    `see-decision-${N}`,
    `notes/task-${N}/draft.md`,
    `artifacts/task-${N}-review/frame.png`,
    `accepted in decision-${N}`,
    `DECISION-${N}`,
  ])
    assert.deepEqual(publicNameProblems(text), ['task number'], text);
});

await test('custom devices are not the old name', () => {
  assert.deepEqual(publicNameProblems(`${SPACED_NAME}ices and customer devotion`), []);
});

await test('ordinary words with a number are not tracker numbers', () => {
  for (const text of [
    'microtask-1',
    'sub-task-2',
    '.gantt-task-12',
    'multitask-3',
    'task-list',
    'task 4',
    '.decision-grid',
    'decision-maker',
    'EXP-001',
  ])
    assert.deepEqual(publicNameProblems(text), [], text);
});

await test('the old repository name and paths of a real machine are found', () => {
  for (const text of [
    OLD_NAME,
    OLD_NAME.toLowerCase(),
    `${OLD_NAME.toUpperCase()}_DIR`,
    SPACED_NAME,
    `(${SPACED_NAME}elopment)`,
    SPACED_NAME.replace(' ', '\u00a0'),
    SPACED_NAME.replace(' ', '&nbsp;'),
    SPACED_NAME.replace(' ', '-').toLowerCase(),
    ['Кастом', 'Дева'].join(' '),
  ])
    assert.deepEqual(publicNameProblems(text), ['internal name'], text);
  for (const text of [HOME_PATH, ['~', 'work', 'notes'].join('/')])
    assert.deepEqual(publicNameProblems(text), ['local path'], text);
  assert.deepEqual(publicNameProblems('/Users/example/.agents/skills'), []);
});

await test('an exception covers the name in one file, and a needless exception is reported', async (t) => {
  const repo = await mkdtemp(join(tmpdir(), 'public-names-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  const files: Record<string, string> = {
    'clean.md': 'microtask-1',
    'excepted.md': `${OLD_NAME} and TASK-${N}`,
    'named.md': OLD_NAME,
    [`notes/task-${N}.md`]: 'clean text under a numbered name',
    'image.bin': `\0TASK-${N}`,
    'renamed.md': 'the name is gone',
  };
  for (const [name, text] of Object.entries(files)) {
    await mkdir(dirname(join(repo, name)), { recursive: true });
    await writeFile(join(repo, name), text);
  }
  const git = (...args: string[]) => {
    assert.equal(spawnSync('git', args, { cwd: repo, env: isolatedGitEnv() }).status, 0);
  };
  git('init', '-q');
  git('add', '.');
  const report = checkPublicNames(repo, [
    { reason: 'invented', files: ['excepted.md', 'renamed.md', 'missing.md'] },
  ]);
  assert.deepEqual(report.problems, [
    'excepted.md: task number',
    'named.md: internal name',
    `notes/task-${N}.md: task number`,
  ]);
  assert.deepEqual(report.stale, ['renamed.md', 'missing.md']);
});

await test('the repository carries no tracker numbers, old names or local paths', () => {
  const { problems, stale } = checkPublicNames(ROOT);
  assert.deepEqual(
    problems,
    [],
    'name the work by its meaning, see scripts/gates/published/public-names.ts',
  );
  assert.deepEqual(stale, [], 'delete these files from NAME_EXCEPTIONS');
});
