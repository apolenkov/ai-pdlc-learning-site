import assert from 'node:assert/strict';
import test from 'node:test';

import { asCommandResult } from './command-test-support.ts';

const failing = (error: object): Promise<{ stdout: string; stderr: string }> =>
  Promise.reject(Object.assign(new Error('command failed'), error));

await test('asCommandResult reports a successful run as status 0 with combined output', async () => {
  const result = await asCommandResult(Promise.resolve({ stdout: 'out', stderr: 'err' }));
  assert.deepEqual(result, { status: 0, output: 'outerr' });
});

await test('asCommandResult leaves the output of a normal failing exit unchanged', async () => {
  const result = await asCommandResult(
    failing({ code: 2, signal: null, killed: false, stdout: 'out', stderr: 'err' }),
  );
  assert.equal(result.status, 2);
  assert.equal(result.output, 'outerr');
});

await test('asCommandResult surfaces signal and killed when a run is killed', async () => {
  const result = await asCommandResult(
    failing({ code: null, signal: 'SIGTERM', killed: true, stdout: '', stderr: '' }),
  );
  assert.equal(result.status, 1);
  assert.match(result.output, /signal: SIGTERM, killed: true/u, result.output);
});
