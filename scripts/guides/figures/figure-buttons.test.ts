import assert from 'node:assert/strict';
import test from 'node:test';

import { editionPages } from '../../i18n/source-text/untranslated-text.ts';
import { planLearningSite } from '../../site/build/build-learning-pages.ts';

const entries = await planLearningSite();
const pages = ['en/', 'ru/', 'he/'].flatMap((folder) => editionPages(entries, folder));
const drawings = pages.flatMap(({ path, html }) =>
  [...html.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gu)]
    .map(([svg]) => ({ path, svg }))
    .filter(({ svg }) => svg.includes('role="button"')),
);

await test('a drawing with buttons is a group, not one image', () => {
  assert.ok(drawings.length > 0);
  assert.deepEqual(
    drawings.filter(({ svg }) => /^<svg\b[^>]*\srole="img"/u.test(svg)).map(({ path }) => path),
    [],
  );
});

await test('the two lines of a button in a drawing are two words apart', () => {
  const glued = drawings.filter(({ svg }) =>
    [...svg.matchAll(/<g\b[^>]*role="button"[\s\S]*?<\/g>/gu)].some(([button]) =>
      button.includes('</text><text'),
    ),
  );
  assert.deepEqual(
    glued.map(({ path }) => path),
    [],
  );
});
