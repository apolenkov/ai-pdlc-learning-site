import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

import { isolatedGitEnv } from '../../lib/git-test-env.ts';
import { isArchive } from './archive-signature.ts';

const GUARD = join(import.meta.dirname, 'corp-guard.ts');
const ZERO = '0'.repeat(40);

await test('a new archive stops the commit and the push until its blob id is allowed', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'corp-guard-archive-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const allow = join(root, 'allow.tsv');
  const env = {
    ...isolatedGitEnv(),
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@example.com',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@example.com',
    CORP_GUARD_STOPLIST: join(root, 'stoplist.tsv'),
    CORP_GUARD_ALLOW: allow,
  };
  const run = (command: string, args: string[], input = '') =>
    spawnSync(command, args, { cwd: root, env, input, encoding: 'utf8' });
  const git = (...args: string[]): string => {
    const result = run('git', args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  await writeFile(join(root, 'stoplist.tsv'), 'host\tsecret\\.example\\.invalid\n');
  git('init', '-q', '-b', 'main');
  // The name says text: the guard looks at the bytes.
  await writeFile(join(root, 'notes.txt'), gzipSync('secret.example.invalid'));
  git('add', 'notes.txt');
  const commit = run(process.execPath, [GUARD, 'pre-commit']);
  git('commit', '-q', '-m', 'add notes');
  const line = `refs/heads/main ${git('rev-parse', 'HEAD')} refs/heads/main ${ZERO}\n`;
  const push = (): ReturnType<typeof run> =>
    run(process.execPath, [GUARD, 'pre-push', 'o', 'u'], line);
  assert.equal(commit.status, 1, commit.stderr);
  assert.match(commit.stderr, /archive or Office file.*: notes\.txt/u);
  assert.equal(push().status, 1);
  assert.match(push().stderr, /archive or Office file.*: blob [0-9a-f]{12}/u);
  await writeFile(allow, `${git('rev-parse', 'HEAD:notes.txt')}\tread by hand\n`);
  const allowed = push();
  assert.equal(allowed.status, 0, allowed.stderr);
});

await test('archives are told by their first bytes, and text, pictures and empty files are not archives', () => {
  for (const head of [
    '504b0304',
    'd0cf11e0a1b11ae1',
    '1f8b08',
    '425a68',
    'fd377a585a00',
    '377abcaf271c',
    '526172211a07',
  ]) {
    assert.equal(isArchive(Buffer.from(`${head}00`, 'hex')), true, head);
  }
  for (const other of [
    Buffer.alloc(0),
    Buffer.from('PK'),
    Buffer.from('plain text'),
    Buffer.from('89504e470d0a1a0a', 'hex'),
  ]) {
    assert.equal(isArchive(other), false);
  }
});
