import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isolateFigurePaths } from './figure-paths.ts';

const ISOLATE = '\u2066';
const END = '\u2069';
const figure = (body: string): string =>
  `<figure class="course-figure course-figure--wide">${body}</figure>`;
const isolated = (label: string): string =>
  isolateFigurePaths(figure(`<text x="1">${label}</text>`))
    .replaceAll(ISOLATE, '[')
    .replaceAll(END, ']')
    .replace(/^.*<text x="1">|<\/text>.*$/gu, '');

await test('a path with a dot or a slash at its edge keeps its direction inside a Hebrew label', () => {
  assert.equal(isolated('\u200f.git/ — תוצאה'), '\u200f[.git/] — תוצאה');
  assert.equal(isolated('.gitignore — תוצאה'), '[.gitignore] — תוצאה');
  assert.equal(isolated('src/ test/ – תוצאה'), '[src/] [test/] – תוצאה');
  assert.equal(isolated('תוצאה ב-changes/archive/.'), 'תוצאה ב-[changes/archive/].');
  assert.equal(isolated('&lt;תאריך&gt;/spec.md'), '[&lt;תאריך&gt;/spec.md]');
  assert.equal(isolated('specs/&lt;תאריך&gt;/'), '[specs/&lt;תאריך&gt;/]');
});

await test('a key of a command and the number of a request keep their signs in front', () => {
  assert.equal(isolated('ללא --skip-specs'), 'ללא [--skip-specs]');
  assert.equal(isolated('הערה ב-!1'), 'הערה ב-[!1]');
  assert.equal(isolated('!1 מוזג אל main'), '[!1] מוזג אל main');
  for (const label of ['תוצאה!', 'ענף limit-rows -- תוצאה', 'Merge Request !1'])
    assert.equal(isolated(label), label);
});

await test('other names, slashes and labels without Hebrew stay as they are', () => {
  for (const label of [
    'spec.md — תוצאה',
    'specs/…/spec.md — תוצאה',
    'Publish Branch / Push תוצאה',
    'תוצאה · &lt;תאריך&gt;',
    'תוצאה 8/8.',
    '.agents/skills/',
  ])
    assert.equal(isolated(label), label);
});

await test('code, the title of a picture, its tags and text outside a diagram stay as they are', () => {
  const kept =
    '<svg aria-label=".git/ תוצאה"><title>.git/ תוצאה</title><desc>.git/ תוצאה</desc></svg><code>.git/ תוצאה</code>';
  assert.equal(isolateFigurePaths(figure(kept)), figure(kept));
  assert.equal(isolateFigurePaths('<p>.git/ תוצאה</p>'), '<p>.git/ תוצאה</p>');
  assert.equal(
    isolateFigurePaths(figure('<figcaption>.git/ תוצאה</figcaption>')),
    figure(`<figcaption>${ISOLATE}.git/${END} תוצאה</figcaption>`),
  );
});
