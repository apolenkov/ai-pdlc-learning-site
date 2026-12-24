import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// The guides send the learner to commits of the stage repositories now joined under stages/: a link to
// the commit in this repository and a `git switch -c <branch> <commit>` command. A squash or rebase
// merge of the join would drop those commits, so every pinned commit must be in this history.
const ROOT = new URL('../../..', import.meta.url).pathname;
const SITE_COMMIT_LINK =
  /github\.com\/apolenkov\/ai-pdlc-learning-site\/(?:tree|blob)\/([0-9a-f]{40})(\/[^\s"'<>#)]*)?/gu;
const SWITCH_COMMAND = /git switch -c \S+ ([0-9a-f]{40})/gu;

const git = (...args: string[]) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });

const guideFiles = (): string[] => {
  const listed = git('ls-files', '-z', '--', 'docs/pages/sdlc-development/guides');
  assert.equal(listed.status, 0, listed.stderr);
  return listed.stdout.split('\0').filter((file) => /\.(?:ts|html)$/u.test(file));
};

const pins = (): { commit: string; path?: string; file: string }[] =>
  guideFiles().flatMap((file) => {
    const text = readFileSync(`${ROOT}${file}`, 'utf8');
    const links = [...text.matchAll(SITE_COMMIT_LINK)].map((match) => {
      const [, commit = '', path] = match;
      return path ? { commit, path: path.slice(1), file } : { commit, file };
    });
    const switches = [...text.matchAll(SWITCH_COMMAND)].map((match) => ({
      commit: match[1] ?? '',
      file,
    }));
    return [...links, ...switches];
  });

await test('the guides pin commits of the joined stage repositories', () => {
  const found = pins();
  assert.ok(found.length >= 10, `only ${String(found.length)} pinned commits found`);
});

await test('every pinned commit, and the file a link names, is in this history', (t) => {
  if (git('rev-parse', '--is-shallow-repository').stdout.trim() === 'true') {
    t.skip('a shallow clone has no history to look in');
    return;
  }
  for (const { commit, path, file } of pins()) {
    assert.equal(git('cat-file', '-e', `${commit}^{commit}`).status, 0, `${file}: ${commit}`);
    if (path)
      assert.equal(git('cat-file', '-e', `${commit}:${path}`).status, 0, `${file}: ${path}`);
  }
});
