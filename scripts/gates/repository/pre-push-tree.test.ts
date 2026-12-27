import '../../lib/git-test-env.ts';

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';

const gate = new URL('../../../.lefthook/pre-push/local-checks.ts', import.meta.url);
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

const createRepository = async (t: TestContext, guard: string): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), 'push-tree-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  git(root, 'init', '-q');
  git(root, 'config', 'user.email', 'test@example.invalid');
  git(root, 'config', 'user.name', 'Test');
  await mkdir(join(root, 'scripts/gates/corp-guard'), { recursive: true });
  await writeFile(join(root, 'scripts/gates/corp-guard/corp-guard.ts'), guard);
  return root;
};

const initialCommit = (root: string): string => {
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'test: initial');
  return git(root, 'rev-parse', 'HEAD');
};

for (const flag of ['', '--assume-unchanged', '--skip-worktree']) {
  await test(`pre-push refuses a changed file with index flag ${flag || 'none'} before other gates`, async (t) => {
    const root = await createRepository(
      t,
      "import { writeFileSync } from 'node:fs'; writeFileSync('ran.txt', 'ran'); process.exit(3);",
    );
    await writeFile(join(root, 'sample.txt'), 'good');
    const sha = initialCommit(root);
    if (flag) git(root, 'update-index', flag, 'sample.txt');
    await writeFile(join(root, 'sample.txt'), 'bad!');
    const result = spawnSync(process.execPath, [gate.pathname, 'origin', 'remote.git'], {
      cwd: root,
      encoding: 'utf8',
      input: `refs/heads/main ${sha} refs/heads/main ${'0'.repeat(40)}\n`,
    });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, flag ? /hidden index flags/u : /working files differ/u);
    await assert.rejects(readFile(join(root, 'ran.txt')), /ENOENT/u);
  });
}

await test('an unchanged tree reaches the other gates but a different outgoing commit does not', async (t) => {
  const root = await createRepository(t, 'process.exit(3);');
  const previous = initialCommit(root);
  git(root, 'commit', '--allow-empty', '-qm', 'test: next');
  const head = git(root, 'rev-parse', 'HEAD');
  const run = (sha: string) =>
    spawnSync(process.execPath, [gate.pathname, 'origin', 'remote.git'], {
      cwd: root,
      encoding: 'utf8',
      input: `refs/heads/main ${sha} refs/heads/main ${'0'.repeat(40)}\n`,
    });
  assert.equal(run(head).status, 3);
  const stale = run(previous);
  assert.equal(stale.status, 1, stale.stderr);
  assert.match(stale.stderr, /outgoing commit is not HEAD/u);
});

await test('the tree check reads regular files by descriptor without reopening their paths', async (t) => {
  const root = await createRepository(t, 'process.exit(3);');
  const head = initialCommit(root);
  const { verifyPushTree } = await import('./pre-push-tree.ts');
  const reads = t.mock.method(fs, 'readFileSync');
  syncBuiltinESMExports();
  try {
    verifyPushTree(root, `refs/heads/main ${head} refs/heads/main ${'0'.repeat(40)}`);
    assert.deepEqual(
      reads.mock.calls.map((call) => typeof call.arguments[0]),
      ['number'],
    );
  } finally {
    reads.mock.restore();
    syncBuiltinESMExports();
  }
});
