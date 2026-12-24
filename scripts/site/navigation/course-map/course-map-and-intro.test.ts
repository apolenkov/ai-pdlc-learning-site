import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { readPageSource } from '../../build/pages/page-parts.ts';

const site = (path: string) =>
  path.endsWith('.html')
    ? readPageSource(`docs/pages/sdlc-development/${path}`)
    : readFile(new URL(`../../../../docs/pages/sdlc-development/${path}`, import.meta.url), 'utf8');
const enhancements = (file: string) => site(`guides/learning-enhancements/${file}`);

/** Declarations of the rule whose selector list is exactly `selector`. */
const rule = (css: string, selector: string): string => {
  const found = [...css.replace(/\/\*[\s\S]*?\*\//gu, '').matchAll(/([^{}]+)\{([^{}]*)\}/gu)].find(
    ([, selectors]) => selectors!.trim() === selector,
  );
  assert.ok(found, `no rule ${selector}`);
  return found[2]!;
};

await test('the whole row of a lesson is its link, and the focus ring goes around the row', async () => {
  const css = await enhancements('08-course-map-and-rhythm.css');
  assert.match(rule(css, '.course-map__step'), /position:\s*relative/u);
  const area = rule(css, '.course-map__body h3 a::after');
  assert.match(area, /position:\s*absolute/u);
  assert.match(area, /inset:\s*0/u);
  assert.match(rule(css, '.course-map__body h3 a:focus-visible::after'), /outline:\s*3px solid/u);
});

await test('the links under the first screen are easy to hit, their text keeps the usual line height', async () => {
  const css = await enhancements('09-route-hub-layout.css');
  assert.match(rule(css, '.head__first a,\n  .course-next__link'), /min-height:\s*44px/u);
  assert.doesNotMatch(rule(css, '.course-next p'), /line-height|min-height/u);
});

await test('the lesson stack starts with its learning goals and keeps the contents beside the reading column', async () => {
  const css = await enhancements('09-step-layout.css');
  assert.match(
    css,
    /body:not\([^)]*\) \.lesson-goal \{[^}]*min-width: 0/u,
    'the learning goal section is a plain block',
  );
  assert.match(
    css,
    /body:not\([^)]*\) #guide-content \{[\s\S]*?grid-template-columns: 232px minmax\(0, 1fr\)/u,
    'the contents stand in the margin column',
  );
});
