import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';

const root = resolve(import.meta.dirname, '../..');

// Assembled at runtime so no scanner flags this source file.
const token = ['ghp', 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3jL5'].join('_');
const neighbour = ['plain', 'neighbour', 'value'].join('-');
const leak = `password=${neighbour} token = ${token}\n`;

/** A real repository whose pre-commit hook runs the secrets job of the project's own lefthook.yml. */
const repository = (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'staged-secrets-'));
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const work = join(dir, 'work');
  const bin = join(dir, 'bin');
  mkdirSync(work);
  mkdirSync(bin);
  const env: NodeJS.ProcessEnv = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !/^(?:GIT_|GITLEAKS_|LEFTHOOK)/u.test(name)),
    ),
    HOME: dir,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
  };
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: work, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'gate');
  git('config', 'user.email', 'gate@example.invalid');
  // The programs the hook needs, without gitleaks.
  symlinkSync(process.execPath, join(bin, 'node'));
  for (const name of ['git', 'sh']) {
    const path = execFileSync('/bin/sh', ['-c', `command -v ${name}`], { env, encoding: 'utf8' });
    symlinkSync(path.trim(), join(bin, name));
  }
  copyFileSync(join(root, 'lefthook.yml'), join(work, 'lefthook.yml'));
  writeFileSync(join(work, 'package.json'), '{"type":"module"}\n');
  writeFileSync(join(work, 'note.txt'), 'nothing secret here\n');
  symlinkSync('note.txt', join(work, 'link.txt'));
  git('add', '.');
  git('commit', '-qm', 'chore: start');
  for (const name of ['.lefthook', 'scripts']) symlinkSync(join(root, name), join(work, name));
  const lefthook = join(root, 'node_modules/.bin/lefthook');
  writeFileSync(
    join(work, '.git/hooks/pre-commit'),
    `#!/bin/sh\nexec '${lefthook}' run --no-auto-install pre-commit --job secrets\n`,
    { mode: 0o755 },
  );
  const commit = (options: string[] = [], path = env.PATH) => {
    const before = git('rev-parse', 'HEAD');
    const result = spawnSync('git', [...options, 'commit', '-m', 'test: sample'], {
      cwd: work,
      env: { ...env, PATH: path },
      encoding: 'utf8',
      timeout: 60_000,
    });
    const recorded = git('rev-parse', 'HEAD') !== before;
    assert.equal(recorded, result.status === 0);
    return { recorded, output: result.stdout + result.stderr };
  };
  const stage = (name: string, text: string) => {
    writeFileSync(join(work, name), text);
    git('add', name);
  };
  return { bin, work, commit, stage };
};

const assertStopped = ({ recorded, output }: { recorded: boolean; output: string }) => {
  assert.ok(!recorded, 'the commit was recorded');
  assert.match(output, /leaks found: 1/u);
  assert.ok(!output.includes(token), 'the key is in the output');
  assert.ok(!output.includes(neighbour), 'the neighbouring value is in the output');
};

await test('a commit with a key stops without showing the line, a clean one passes', (t) => {
  const { commit, stage } = repository(t);
  stage('sample.txt', leak);
  assertStopped(commit());
  stage('sample.txt', 'plain text\n');
  const clean = commit();
  assert.ok(clean.recorded, clean.output);
  assert.match(clean.output, /no leaks found/u);
});

await test('a commit with a key stops when Git colours its output', (t) => {
  const { commit, stage } = repository(t);
  stage('sample.txt', leak);
  for (const name of ['color.ui', 'color.diff']) {
    assertStopped(commit(['-c', `${name}=always`]));
  }
});

await test('a commit that turns a link into a file with a key stops', (t) => {
  const { commit, stage, work } = repository(t);
  unlinkSync(join(work, 'link.txt'));
  stage('link.txt', leak);
  assertStopped(commit());
});

await test('without gitleaks the commit stops and says how to install it', (t) => {
  const { bin, commit, stage } = repository(t);
  stage('sample.txt', 'plain text\n');
  const { recorded, output } = commit([], bin);
  assert.ok(!recorded, 'the commit was recorded');
  assert.match(output, /install gitleaks: brew install gitleaks/u);
});
