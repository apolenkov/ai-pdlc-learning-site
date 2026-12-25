import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { readSceneParts } from '../../../video/_shared/pilot-en/scene-changes.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));

function filmsWithPilot(): string[] {
  return readdirSync(join(root, 'video'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((film) => existsSync(join(root, 'video', film, 'pilot-en', 'scenes.json')));
}

await test('the films with a pilot-en folder are found', () => {
  assert.ok(filmsWithPilot().length > 0);
});

for (const film of filmsWithPilot()) {
  await test(`every pilot-en scene search string of ${film} matches its scene`, async () => {
    const parts = await readSceneParts(join(root, 'video', film, 'pilot-en'), film);
    assert.ok(parts.length > 0, `${film}: pilot-en/scenes.json lists no scene parts`);
    const byFile = new Map<string, { part: string; pairs: [string, string][] }>();
    for (const { part, file, pairs } of parts) {
      assert.ok(!byFile.has(file), `${film}: ${file} is listed twice, in ${part} too`);
      byFile.set(file, { part, pairs });
    }
    for (const [file, { part, pairs }] of byFile) {
      let text = readFileSync(join(root, 'video', film, 'film', file), 'utf8');
      for (const [from, to] of pairs) {
        assert.ok(text.includes(from), `${film}: ${part}: ${file}: missing ${from}`);
        text = text.replaceAll(from, to);
      }
    }
  });
}
