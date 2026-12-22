import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  alignments,
  staleAlignments,
  writeAlignments,
} from '../../../video/_shared/build-alignment.ts';

await test('части склеиваются в опубликованный alignment байт в байт', () => {
  const scene = alignments().find(({ path }) =>
    path.endsWith('landing-team-long/film/assets/vo/scene-02.alignment.json'),
  );
  assert.equal(
    createHash('sha256').update(scene!.text).digest('hex'),
    '1b4ddfefa800e13b5d3870298897dea13bf59b5a674c70aeba1b3626ea7d6482',
  );
});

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
