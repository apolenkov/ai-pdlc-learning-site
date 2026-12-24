import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { fileTargets } from '../lib/markdown-links.ts';

/** The parts sit one level below the guide, so a relative link reaches its file through `../`. */
const PARTS = resolve(
  import.meta.dirname,
  '../../docs/pages/sdlc-development/guides/metarepository',
);

await test('every relative link of a part of the metarepository guide leads to an existing file', () => {
  let checked = 0;
  for (const name of readdirSync(PARTS)
    .filter((name) => name.endsWith('.md'))
    .sort()) {
    for (const target of fileTargets(readFileSync(resolve(PARTS, name), 'utf8'))) {
      checked += 1;
      assert.ok(existsSync(resolve(PARTS, target)), `${name}: ${target}`);
    }
  }
  assert.ok(checked > 0, 'the parts keep relative links that the check covers');
});
