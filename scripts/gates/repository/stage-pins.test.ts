import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { gitCommand, isolatedGitEnv } from '../../lib/git-test-env.ts';

// The guides send the learner to commits of the stage repositories now joined under stages/: a link to
// the commit in this repository and a `git switch -c <branch> <commit>` command. A squash or rebase
// merge of the join would drop those commits, so every pinned commit must be in this history.
const ROOT = new URL('../../..', import.meta.url).pathname;
const SITE_COMMIT_LINK =
  /github\.com\/apolenkov\/ai-pdlc-learning-site\/(?:tree|blob)\/([0-9a-f]{40})(\/[^\s"'<>#)]*)?/gu;
const SWITCH_COMMAND = /git switch -c \S+ ([0-9a-f]{40})/gu;

const gitIn =
  (root: string) =>
  (...args: string[]) =>
    spawnSync('git', args, { cwd: root, encoding: 'utf8', env: isolatedGitEnv() });
const git = gitIn(ROOT);

const guideFiles = (root: string): string[] => {
  const listed = gitIn(root)('ls-files', '-z', '--', 'docs/pages/sdlc-development/guides');
  assert.equal(listed.status, 0, listed.stderr);
  return listed.stdout.split('\0').filter((file) => /\.(?:ts|html)$/u.test(file));
};

const pins = (root: string): { commit: string; path?: string; file: string }[] =>
  guideFiles(root).flatMap((file) => {
    const text = readFileSync(join(root, file), 'utf8');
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

const assertPinsInHistory = (root: string): void => {
  for (const { commit, path, file } of pins(root)) {
    assert.equal(
      gitIn(root)('cat-file', '-e', `${commit}^{commit}`).status,
      0,
      `${file}: ${commit}`,
    );
    if (path)
      assert.equal(
        gitIn(root)('cat-file', '-e', `${commit}:${path}`).status,
        0,
        `${file}: ${path}`,
      );
  }
};

await test('the guides pin commits of the joined stage repositories', () => {
  const found = pins(ROOT);
  assert.ok(found.length >= 10, `only ${String(found.length)} pinned commits found`);
});

await test('every pinned commit, and the file a link names, is in this history', () => {
  // A shallow clone has no history to look in; the project only checks full clones (checks.yml
  // fetches with fetch-depth 0, gitleaks and commitlint also need every commit), so a shallow
  // checkout is reported instead of passing silently.
  assert.equal(
    git('rev-parse', '--is-shallow-repository').stdout.trim(),
    'false',
    'the pinned commits need the full history: clone the repository without --depth',
  );
  assertPinsInHistory(ROOT);
});

// The identity of the throwaway commits; the helper keeps the settings of the machine out.
const learnerGit =
  (cwd: string) =>
  (...args: string[]): string =>
    gitCommand(cwd, '-c', 'user.email=learner@example.invalid', '-c', 'user.name=Learner', ...args);

const GUIDE_RELATIVE = 'docs/pages/sdlc-development/guides/p2-git.html';

await test('the history check reports the commit a squash merge of the join dropped', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'stage-pins-'));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const squashed = mkdtempSync(join(tmpdir(), 'stage-pins-squashed-'));
  t.after(() => {
    rmSync(squashed, { recursive: true, force: true });
  });
  learnerGit(root)('init', '--quiet', '-b', 'main');
  mkdirSync(join(root, 'docs'), { recursive: true });
  writeFileSync(join(root, 'docs/notes.md'), 'a file of the joined stage repository\n');
  learnerGit(root)('add', 'docs/notes.md');
  learnerGit(root)('commit', '--quiet', '-m', 'join a stage repository');
  const commit = learnerGit(root)('rev-parse', 'HEAD');
  const guide = `<a href="https://github.com/apolenkov/ai-pdlc-learning-site/blob/${commit}/docs/notes.md">the joined commit</a>\n`;
  mkdirSync(join(root, 'docs/pages/sdlc-development/guides'), { recursive: true });
  writeFileSync(join(root, GUIDE_RELATIVE), guide);
  learnerGit(root)('add', '.');
  learnerGit(root)('commit', '--quiet', '-m', 'the guide pins the joined commit');
  assertPinsInHistory(root);
  // The same guide in a history that lost the commit, as a squash merge of the join leaves it.
  learnerGit(squashed)('init', '--quiet', '-b', 'main');
  mkdirSync(join(squashed, 'docs/pages/sdlc-development/guides'), { recursive: true });
  writeFileSync(join(squashed, GUIDE_RELATIVE), guide);
  learnerGit(squashed)('add', '.');
  learnerGit(squashed)('commit', '--quiet', '-m', 'a squashed join lost the pinned commit');
  assert.throws(
    () => {
      assertPinsInHistory(squashed);
    },
    new RegExp(commit, 'u'),
  );
});
