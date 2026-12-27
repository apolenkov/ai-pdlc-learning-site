// The key check reads every kind of file this repository keeps in Git, and finds under the real paths
// exactly what one gitleaks run over the checkout finds.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { constants, tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { gitCommand, isolatedGitEnv } from '../lib/git-test-env.ts';

const ROOT = resolve(import.meta.dirname, '../..');
// Assembled at runtime so no scanner flags this source file.
const KEY = ['ghp', 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3jL5'].join('_');
const SAMPLE_BYTES = 15_000;
const POLL_MS = 50;

/** The extension; a dotfile without one is a kind of its own. */
const kindOf = (path: string): string => {
  const name = basename(path);
  return extname(name) || (name.startsWith('.') ? name : 'no extension');
};

/** One tracked file of each kind, and the lock file, which gitleaks knows by name. */
const samples = (): string[] => {
  const paths = gitCommand(ROOT, 'ls-files', '-s', '-z')
    .split('\0')
    .filter((entry) => entry.startsWith('100'))
    .map((entry) => entry.slice(entry.indexOf('\t') + 1));
  const kinds = Map.groupBy(paths, kindOf);
  return ['package-lock.json', ...[...kinds.values()].flatMap((group) => group.slice(0, 1))];
};

/** The start of a real file with a key: at the end of a text, in the middle of a binary file. */
const withKey = (path: string): Buffer => {
  const content = readFileSync(join(ROOT, path)).subarray(0, SAMPLE_BYTES);
  const at = content.includes(0) ? Math.floor(content.length / 2) : content.length;
  return Buffer.concat([
    content.subarray(0, at),
    Buffer.from(`\ntoken = ${KEY}\n`),
    content.subarray(at),
  ]);
};

const findings = (report: string): string[] => {
  const list: unknown = JSON.parse(readFileSync(report, 'utf8'));
  assert.ok(Array.isArray(list), report);
  return list
    .map((item: unknown) =>
      ['File', 'StartLine', 'RuleID']
        .map((name) => String(Reflect.get(Object(item), name)))
        .join(' '),
    )
    .sort();
};

await test('a key is found in every kind of file in Git, binary ones included', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'key-kinds-'));
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const checkout = join(dir, 'checkout');
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  mkdirSync(checkout);
  const paths = samples();
  for (const kind of [
    '.ts',
    '.json',
    '.md',
    '.html',
    '.css',
    '.vtt',
    '.svg',
    '.png',
    '.webp',
    '.woff2',
  ]) {
    assert.ok(
      paths.some((path) => path.endsWith(kind)),
      kind,
    );
  }
  for (const [index, path] of paths.entries()) {
    const file = join(checkout, String(index), basename(path));
    mkdirSync(dirname(file));
    writeFileSync(file, withKey(path));
  }
  // The signature of a binary format in a file without zero bytes.
  writeFileSync(join(checkout, 'signature.pdf'), `%PDF-1.4\ntoken = ${KEY}\n`);
  gitCommand(checkout, 'init', '-q');
  gitCommand(checkout, 'add', '-A', '-f');
  gitCommand(
    checkout,
    '-c',
    'user.name=gate',
    '-c',
    'user.email=gate@example.invalid',
    'commit',
    '-qm',
    'test: kinds',
  );

  // The real program, with a report named after the folder it reads.
  const program = execFileSync('/bin/sh', ['-c', 'command -v gitleaks'], {
    encoding: 'utf8',
  }).trim();
  writeFileSync(
    join(bin, 'gitleaks'),
    `#!/bin/sh\nexec '${program}' "$@" --report-format json --report-path "${dir}/$(basename "$PWD").json"\n`,
    { mode: 0o755 },
  );
  const env = { ...isolatedGitEnv(), PATH: `${bin}:${process.env.PATH ?? ''}` };
  const scan = (command: string, args: string[]) =>
    spawnSync(command, args, { cwd: checkout, env, encoding: 'utf8' });
  const direct = scan('gitleaks', ['dir', '--no-banner', '--redact', '.']);
  const gate = scan(process.execPath, [join(ROOT, 'scripts/gates/key-scan.ts')]);
  assert.deepEqual([direct.status, gate.status], [1, 1], gate.stderr);
  assert.ok(!(gate.stdout + gate.stderr).includes(KEY), 'the key is shown');

  assert.deepEqual(findings(join(dir, 'files.json')), findings(join(dir, 'checkout.json')));
  const read = new Set(findings(join(dir, 'text.json')).map((line) => Number.parseInt(line, 10)));
  const tree = gitCommand(checkout, 'ls-tree', '-r', '--name-only', '-z', 'HEAD').split('\0');
  assert.deepEqual(
    tree.filter((path, index) => path !== '' && !read.has(index)),
    [],
    'a key in these files is not found',
  );
});

/** A running key check in a process group of its own; the scanners write their process ids and wait. */
const waitingScan = async (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'key-signal-'));
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const folder = (name: string): string => {
    mkdirSync(join(dir, name));
    return join(dir, name);
  };
  const work = folder('work');
  const bin = folder('bin');
  const scratch = folder('scratch');
  const ids = folder('ids');
  gitCommand(work, 'init', '-q');
  writeFileSync(join(work, 'plain.txt'), 'plain text\n');
  gitCommand(work, 'add', '-A');
  const identity = ['-c', 'user.name=gate', '-c', 'user.email=gate@example.invalid'];
  gitCommand(work, ...identity, 'commit', '-qm', 'test: sample');
  // A scanner that does not listen to the signals: the check itself has to stop it.
  writeFileSync(
    join(bin, 'gitleaks'),
    `#!/bin/sh\ntrap '' HUP INT TERM\n: > "${ids}/$$"\nexec sleep 60\n`,
    { mode: 0o755 },
  );
  const check = spawn(process.execPath, [join(ROOT, 'scripts/gates/key-scan.ts')], {
    cwd: work,
    detached: true,
    env: { ...isolatedGitEnv(), PATH: `${bin}:${process.env.PATH ?? ''}`, TMPDIR: scratch },
    stdio: 'ignore',
  });
  while (readdirSync(ids).length < 2) await delay(POLL_MS, undefined, { signal: t.signal });
  assert.equal(readdirSync(scratch).length, 1, 'the copy is there while the scanners run');
  return { check, scratch, scanners: readdirSync(ids).map(Number) };
};

const alive = (id: number): boolean => spawnSync('kill', ['-0', String(id)]).status === 0;

for (const signal of ['SIGHUP', 'SIGINT', 'SIGTERM'] as const) {
  await test(
    `${signal} stops the scanners and removes the copy`,
    { timeout: 60_000 },
    async (t) => {
      const { check, scratch, scanners } = await waitingScan(t);
      assert.ok(check.pid);
      const closed = once(check, 'close');
      process.kill(-check.pid, signal);
      assert.deepEqual(await closed, [128 + constants.signals[signal], null]);
      assert.deepEqual(readdirSync(scratch), []);
      assert.deepEqual(scanners.filter(alive), []);
    },
  );
}
