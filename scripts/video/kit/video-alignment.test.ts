import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { staleAlignments, writeAlignments } from '../../../video/_shared/build-alignment.ts';

await test('порядок частей числовой, изменённый файл не затирается', () => {
  const root = mkdtempSync(join(tmpdir(), 'alignment-'));
  try {
    const shared = join(root, '_shared');
    mkdirSync(join(shared, 'alignment/alpha'), { recursive: true });
    for (const n of [1, 2, 10])
      writeFileSync(join(shared, `alignment/alpha/scene-1.${n}.json`), `{"characters":[${n}]}`);
    const file = join(root, 'alpha/film/assets/vo/scene-1.alignment.json');
    writeAlignments(shared);
    assert.equal(readFileSync(file, 'utf8'), '{"characters":[1,2,10]}');
    writeFileSync(file, '{}');
    writeAlignments(shared);
    assert.equal(readFileSync(file, 'utf8'), '{}');
    assert.deepEqual(staleAlignments(shared), [file]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
