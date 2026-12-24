import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

const ROOT = resolve(import.meta.dirname, '../..');
const SCOPES = [
  {
    config: 'stryker.guard.config.json',
    files: [
      'scripts/site/build/build-learning-pages.ts',
      'scripts/site/build/pages/course-pages.ts',
    ],
    mutated: [
      'const hashes',
      'export const planLearningSite',
      'export const buildLearningSite',
      "script-src-attr 'unsafe-hashes'",
      'export const bundleMotion',
      'const physicalPath',
      'const assertNoOutputSymlinks',
      'export const assertSafeOutputDir',
    ],
  },
  {
    config: 'stryker.course-map.config.json',
    files: ['scripts/site/navigation/course-map/course-map.ts'],
    mutated: [
      'export const spliceCourseMap',
      'export const renderRouteSteps',
      'export const MAP_START',
      'export const FILM_MANIFESTS',
      'export const renderCourseMap',
      'export const readCourseNames',
      "'Course pages need title and page'",
    ],
  },
] as const;

const checkScope = (source: string): void => {
  assert.doesNotMatch(source, /Stryker\s+disable\s+all\b/iu);
};

for (const scope of SCOPES)
  await test(`${scope.config} mutates whole files without blanket exclusions`, async () => {
    const config: unknown = JSON.parse(await readFile(resolve(ROOT, scope.config), 'utf8'));
    assert.ok(
      config && typeof config === 'object' && 'mutate' in config && Array.isArray(config.mutate),
    );
    assert.deepEqual(config.mutate, scope.files);
    const sources = await Promise.all(
      scope.files.map((path) => readFile(resolve(ROOT, path), 'utf8')),
    );
    for (const source of sources) checkScope(source);
    for (const name of scope.mutated)
      assert.ok(
        sources.some((source) => source.includes(name)),
        name,
      );
  });

await test('even a temporary blanket exclusion breaks full-file mutation', () => {
  assert.throws(() => {
    checkScope('// Stryker disable all\nconst a = 1;\n// Stryker restore all');
  });
});
