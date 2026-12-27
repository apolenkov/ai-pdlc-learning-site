import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  sketchVariants,
  staleVariants,
  writeVariants,
} from '../../../video/_shared/build-sketch-variants.ts';
import { filmCopies } from '../../../video/_shared/film-copies.ts';

const shared = join(import.meta.dirname, '../../../video/_shared');

await test('каждый общий kit/sketches.js из film-copies.json собирается подготовкой', () => {
  const built = new Set(sketchVariants(shared).map(({ path }) => path));
  const wanted = filmCopies()
    .map(({ source }) => source)
    .filter((source) => /_shared\/variants\/[^/]+\/kit\/sketches\.js$/u.test(source));
  assert.ok(wanted.length > 0);
  for (const source of wanted) assert.ok(built.has(source), source);
});

await test('вариант собирается из набора своего ролика; отставший файл называется', () => {
  const root = mkdtempSync(join(tmpdir(), 'sketch-variants-'));
  try {
    const dir = join(root, '_shared');
    mkdirSync(join(dir, 'sketches'), { recursive: true });
    const variant = '_shared/variants/alpha/kit/sketches.js';
    writeFileSync(join(dir, 'film-copies.json'), JSON.stringify({ [variant]: [] }));
    writeFileSync(
      join(dir, 'sketch-sets.json'),
      JSON.stringify({ alpha: { 'b.svg': 'two.svg', 'a.svg': 'one.svg' } }),
    );
    writeFileSync(join(dir, 'sketches/one.svg'), '<svg>\n  <g/>\n</svg>\n');
    writeFileSync(join(dir, 'sketches/two.svg'), '<svg/>');
    assert.deepEqual(staleVariants(dir), []);
    assert.equal(writeVariants(dir), 1);
    const prepared = join(root, variant);
    utimesSync(prepared, 1, 1);
    writeVariants(dir);
    assert.equal(statSync(prepared).mtimeMs, 1000);
    assert.match(
      readFileSync(join(root, variant), 'utf8'),
      /window\.SKETCHES = \{\n"a": "<svg><g\/><\/svg>",\n"b": "<svg\/>"\n\};\n$/u,
    );
    writeFileSync(join(dir, 'sketches/two.svg'), '<svg><g/></svg>');
    assert.deepEqual(staleVariants(dir), [join(root, variant)]);
    writeVariants(dir);
    assert.deepEqual(staleVariants(dir), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
