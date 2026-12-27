// The check of the kits calls every kit, whatever the others return, and believes only the test reporter.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { constants, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { gitCommand, isolatedGitEnv } from '../lib/git-test-env.ts';
import { STAGE_CHECKS } from './check-stages.ts';

const CHECK = resolve(import.meta.dirname, 'check-stages.ts');
const INSTALL = 'ci --ignore-scripts --prefer-offline --no-audit --no-fund';
const POLL_MS = 50;
const MOST_TESTS = Math.max(...STAGE_CHECKS.map(({ minTests }) => minTests));

/** A repository with the folders of all kits, and an npm that records its calls and runs real tests. */
const course = (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'stage-calls-'));
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const work = join(dir, 'work');
  const scratch = join(dir, 'scratch');
  mkdirSync(work);
  mkdirSync(scratch);
  for (const { stage, packageDir } of STAGE_CHECKS) {
    mkdirSync(join(work, 'stages', stage, packageDir), { recursive: true });
    writeFileSync(join(work, 'stages', stage, packageDir, 'package.json'), '{}\n');
  }
  gitCommand(work, 'init', '-q');
  gitCommand(work, 'add', '-A');
  const identity = ['-c', 'user.name=gate', '-c', 'user.email=gate@example.invalid'];
  gitCommand(work, ...identity, 'commit', '-qm', 'test: kits');
  const sample = join(dir, 'sample.test.mjs');
  writeFileSync(
    sample,
    `import test from 'node:test';\nfor (let n = 0; n < ${String(MOST_TESTS)}; n += 1) test(String(n), () => {});\n`,
  );
  const calls = join(dir, 'calls.log');
  const env = {
    ...isolatedGitEnv(),
    NODE_TEST_CONTEXT: undefined,
    PATH: `${dir}:${process.env.PATH ?? ''}`,
    TMPDIR: scratch,
  };
  /** `body` is shell code that sees the call as "$call": the kit folder and the npm arguments. */
  const npm = (body: string) => {
    writeFileSync(calls, '');
    writeFileSync(
      join(dir, 'npm'),
      `#!/bin/sh
call="\${PWD##*/course/stages/} $*"
echo "$call" >> '${calls}'
${body}
[ "$1" = ci ] || exec '${process.execPath}' --test '${sample}'
`,
      { mode: 0o755 },
    );
  };
  const run = (body: string) => {
    npm(body);
    const result = spawnSync(process.execPath, [CHECK], { cwd: work, env, encoding: 'utf8' });
    assert.deepEqual(readdirSync(scratch), [], 'the clone stays');
    return {
      status: result.status,
      calls: readFileSync(calls, 'utf8').trim().split('\n'),
      failed: [...result.stderr.matchAll(/^\[stages\] (\S+): \S+ failed/gmu)].map(
        ([, name]) => name,
      ),
      stderr: result.stderr,
    };
  };
  return { calls, dir, env, npm, run, scratch, work };
};

const folder = (stage: string, packageDir: string): string => join(stage, packageDir);
const allCalls = STAGE_CHECKS.flatMap(({ stage, packageDir, script }) => [
  `${folder(stage, packageDir)} ${INSTALL}`,
  `${folder(stage, packageDir)} run ${script}`,
]);

await test('every kit is installed and checked, in the order of the table', (t) => {
  const { status, calls, failed, stderr } = course(t).run('');
  assert.deepEqual(failed, [], stderr);
  assert.equal(status, 0);
  assert.deepEqual(calls, allCalls);
});

await test('a failing kit fails the check and does not hide the kits after it', (t) => {
  const { run } = course(t);
  const middle = run('[ "$call" = "stage-3 run check" ] && exit 1');
  assert.deepEqual([middle.status, middle.failed], [1, ['stage-3']]);
  assert.deepEqual(middle.calls, allCalls);
  const install = run('case "$call" in "stage-3 ci "*) exit 1 ;; esac');
  assert.deepEqual([install.status, install.failed], [1, ['stage-3']]);
  assert.deepEqual(
    install.calls,
    allCalls.filter((call) => call !== 'stage-3 run check'),
  );
});

await test('a kit whose command starts no test run fails, whichever kit it is', (t) => {
  const { run } = course(t);
  for (const { stage, packageDir } of STAGE_CHECKS) {
    const silent = run(`case "$call" in "${folder(stage, packageDir)} run "*) exit 0 ;; esac`);
    assert.deepEqual([silent.status, silent.failed], [1, [stage]]);
    assert.match(silent.stderr, /no proof that at least \d+ tests ran/u);
  }
});

await test('uncommitted changes in the kits stop the check before any call', (t) => {
  const { work, run } = course(t);
  writeFileSync(join(work, 'stages/new.txt'), 'new\n');
  const { status, calls } = run('');
  assert.deepEqual([status, calls], [1, ['']]);
});

const alive = (id: number): boolean => spawnSync('kill', ['-0', String(id)]).status === 0;

for (const signal of ['SIGHUP', 'SIGINT', 'SIGTERM'] as const) {
  await test(
    `${signal} during an install ends npm and removes the clone`,
    { timeout: 60_000 },
    async (t) => {
      const { calls, dir, env, npm, scratch, work } = course(t);
      const ids = join(dir, 'ids');
      mkdirSync(ids);
      // npm and a program it started; neither listens to the signals, so the check itself has to end them.
      npm(`trap '' HUP INT TERM; sleep 60 & : > "${ids}/$!"; : > "${ids}/$$"; wait`);
      const check = spawn(process.execPath, [CHECK], {
        cwd: work,
        detached: true,
        env,
        stdio: 'ignore',
      });
      while (readdirSync(ids).length < 2) await delay(POLL_MS, undefined, { signal: t.signal });
      assert.equal(readdirSync(scratch).length, 1, 'the clone is there during the install');
      assert.ok(check.pid);
      const closed = once(check, 'close');
      process.kill(-check.pid, signal);
      assert.deepEqual(await closed, [128 + constants.signals[signal], null]);
      assert.deepEqual(readdirSync(scratch), []);
      assert.deepEqual(readdirSync(ids).map(Number).filter(alive), []);
      assert.equal(
        readFileSync(calls, 'utf8').trim().split('\n').length,
        1,
        'no kit after the signal',
      );
    },
  );
}
