import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { guideContent } from '../../../../docs/pages/sdlc-development/guides/guide-stages.ts';
import routeSteps from '../../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { METAREPOSITORY_CHECK, renderRouteChecks, ROUTE_CHECKS } from './route-checks.ts';

const ROOT = resolve(import.meta.dirname, '../../../..');
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item): item is string => typeof item === 'string');
const markdownIds = async (file: string): Promise<string[]> => {
  const markdown = await readFile(resolve(ROOT, file), 'utf8');
  const block = /<ul class="check">([\s\S]*?)<\/ul>/u.exec(markdown)?.[1] ?? '';
  return [...block.matchAll(/<li\b[^>]*\bdata-check="([^"]+)"/gu)].flatMap((match) =>
    match[1] ? [match[1]] : [],
  );
};

await test('the published route-checks file matches the lesson content and every route step has named checks', async () => {
  const published = await readFile(resolve(ROOT, ROUTE_CHECKS), 'utf8');
  assert.equal(await renderRouteChecks(), published);
  const parsed: unknown = JSON.parse(published);
  assert.ok(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  assert.deepEqual(Object.keys(parsed).sort(), routeSteps.map((step) => step.id).sort());
  for (const [lesson, ids] of Object.entries(parsed)) {
    if (!isStringList(ids) || ids.length === 0) throw new Error(`${lesson}: check names`);
    const unique = new Set(ids);
    assert.equal(unique.size, ids.length, `${lesson}: unique names`);
    for (const id of ids) assert.match(id, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u);
  }
});

await test('the self-check ids of the markdown metarepository guide match both languages and the generated list', async () => {
  const english = await markdownIds(METAREPOSITORY_CHECK);
  const russian = await markdownIds(
    'docs/pages/sdlc-development/guides/metarepository/02-check.ru.md',
  );
  assert.ok(english.length > 0);
  assert.deepEqual(russian, english);
  const parsed: unknown = JSON.parse(await readFile(resolve(ROOT, ROUTE_CHECKS), 'utf8'));
  assert.ok(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  assert.ok('metarepo' in parsed);
  assert.deepEqual(parsed.metarepo, english);
});

await test('stage guides keep one unique permanent name per self-check item', () => {
  for (const [lesson, guide] of Object.entries(guideContent.stages)) {
    const ids = guide.check.map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length, `${lesson}: unique names`);
    for (const id of ids) assert.match(id, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, lesson);
  }
});
