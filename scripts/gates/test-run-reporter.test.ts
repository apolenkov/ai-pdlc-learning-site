import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { judgeRun } from './test-run-reporter.ts';

const REPORTER = new URL('test-run-reporter.ts', import.meta.url).href;
const passing = 'test("runs", () => { assert.ok(process.pid); });\n';

const run = (source: string, minimum: number) => {
  const directory = mkdtempSync(join(tmpdir(), 'test-run-'));
  try {
    writeFileSync(
      join(directory, 'sample.test.mjs'),
      'import assert from "node:assert/strict";\nimport { describe, test } from "node:test";\n' +
        source,
    );
    const env: NodeJS.ProcessEnv = { ...process.env, TEST_MIN_EXECUTED: String(minimum) };
    // A nested node --test run would otherwise report to this process instead of its reporter.
    delete env['NODE_TEST_CONTEXT'];
    delete env['NODE_OPTIONS'];
    const args = [
      '--test',
      `--test-reporter=${REPORTER}`,
      '--test-reporter-destination=stderr',
      'sample.test.mjs',
    ];
    return spawnSync(process.execPath, args, { cwd: directory, env, encoding: 'utf8' });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

await test('a run where every test ran passes', () => {
  const result = run(passing, 1);
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Test run rejected/u);
});

await test('a skipped test, a skipped suite, a todo and a short run fail', () => {
  for (const [source, minimum, problem] of [
    [passing + 'test.skip("silenced", () => {});\n', 1, /> silenced/u],
    [passing + 'describe.skip("group", () => {});\n', 1, /> group/u],
    [passing + 'test.todo("later");\n', 1, /> later/u],
    [passing, 2, /executed 1 tests, expected at least 2/u],
  ] as const) {
    const result = run(source, minimum);
    assert.equal(result.status, 1, source);
    assert.match(result.stderr, problem);
  }
});

await test('an accepted run leaves a receipt with the number of its tests, a rejected one does not', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'test-receipt-'));
  t.after(() => {
    delete process.env.TEST_RUN_RECEIPT;
    rmSync(directory, { recursive: true, force: true });
  });
  const receipt = join(directory, 'receipt');
  process.env.TEST_RUN_RECEIPT = receipt;
  assert.equal(run(passing, 2).status, 1);
  assert.ok(!existsSync(receipt));
  assert.equal(run(passing + passing, 2).status, 0);
  assert.equal(readFileSync(receipt, 'utf8'), '2');
});

await test('a listed skip passes only with its own name and reason', () => {
  const listed = { file: 'a.test.ts', name: 'needs a browser', reason: 'no browser' };
  const skipped = { ...listed, file: new URL('../../a.test.ts', import.meta.url).pathname };
  assert.deepEqual(judgeRun(1, [skipped], 1, [listed]), []);
  assert.equal(judgeRun(1, [{ ...skipped, reason: 'other' }], 1, [listed]).length, 1);
  assert.equal(judgeRun(1, [], Number.NaN).length, 1);
});
