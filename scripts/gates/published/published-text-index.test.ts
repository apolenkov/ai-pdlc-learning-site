import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

import { publishedTextProblems } from './published-text.ts';

// An invented word, not a real company, product or model.
const WORD = 'quibblewump';

await test('a name inside a compressed page of the search index is found', async (t) => {
  const site = await mkdtemp(join(tmpdir(), 'site-index-'));
  t.after(() => rm(site, { recursive: true, force: true }));
  const names = new Set([createHash('sha256').update(WORD).digest('hex')]);
  await writeFile(join(site, 'en_1.pf_fragment'), gzipSync(`{"content":"about ${WORD}"}`));
  await writeFile(join(site, 'en_2.pf_fragment'), gzipSync('{"content":"ordinary words"}'));
  assert.deepEqual(await publishedTextProblems(site, names), ['en_1.pf_fragment: internal name']);
});
