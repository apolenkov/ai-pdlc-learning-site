import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { readIfExists } from './read-if-exists.ts';

await test('readIfExists skips only a missing file', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'read-if-exists-'));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  writeFileSync(join(root, 'a.txt'), 'text');
  assert.equal(readIfExists(join(root, 'a.txt'))?.toString('utf8'), 'text');
  assert.equal(readIfExists(join(root, 'none.txt')), undefined);
  assert.throws(() => readIfExists(root), { code: 'EISDIR' });
});
