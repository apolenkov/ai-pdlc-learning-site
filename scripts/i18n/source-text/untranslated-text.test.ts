import assert from 'node:assert/strict';
import test from 'node:test';

import { build } from 'esbuild';

import { planLearningSite } from '../../site/build/build-learning-pages.ts';
import { translateHtml } from '../html.ts';
import { KEPT_IN_HEBREW, KEPT_ON_PAGES, PARTS_OF_LABELS, SCRIPT_CODE } from './kept-in-english.ts';
import {
  assertTranslated,
  BROWSER_RENDERERS,
  browserScriptTexts,
  editionPages,
  englishOnPage,
  filledLabels,
  hasRussianText,
  untranslatedText,
  withoutHebrew,
} from './untranslated-text.ts';

const FOLDERS = { ru: 'ru/', he: 'he/' } as const;
const entries = await planLearningSite();

await test('every string of the Russian and the Hebrew edition is translated or named as English', () => {
  assert.ok(editionPages(entries, FOLDERS.ru).length > 40);
  assert.ok(editionPages(entries, FOLDERS.he).length > 40);
  assert.ok(browserScriptTexts().length > 60);
  assert.deepEqual(untranslatedText(entries, FOLDERS), []);
});

await test('the list of English names has no string that the site does not have', () => {
  const shown = new Set([
    ...editionPages(entries, FOLDERS.ru).flatMap(({ html }) => englishOnPage(html, 'ru')),
    ...editionPages(entries, FOLDERS.he).flatMap(({ html }) => englishOnPage(html, 'he')),
  ]);
  assert.deepEqual(
    [...KEPT_ON_PAGES, ...KEPT_IN_HEBREW].filter((text) => !shown.has(text)),
    [],
  );
  const written = new Set(browserScriptTexts().map(({ text }) => text));
  assert.deepEqual(
    [...SCRIPT_CODE, ...PARTS_OF_LABELS].filter((text) => !written.has(text)),
    [],
  );
});

await test('a name with places for a line break and direction marks is one string', () => {
  assert.deepEqual(englishOnPage('<p>\u2066openspec/<wbr>changes/\u2069</p>', 'he'), [
    'openspec/changes/',
  ]);
});

await test('one lost entry of a dictionary stops the build and names the page and the string', () => {
  const html = '<main><p>Course map</p><p>Open the file</p><code>git status</code></main>';
  const page = (dictionary: Record<string, string>) => [
    { path: 'ru/page.html', content: translateHtml(html, 'ru', dictionary) },
  ];
  const full = { 'Course map': 'Карта курса', 'Open the file': 'Откройте файл' };
  assert.doesNotThrow(() => {
    assertTranslated(page(full), { ru: 'ru/' });
  });
  assert.throws(() => {
    assertTranslated(page({ 'Course map': 'Карта курса' }), { ru: 'ru/' });
  }, /for 1 strings[^]*\nru\/page\.html: Open the file$/u);
});

await test('a label with expressions needs a text for each of its parts', () => {
  assert.equal(hasRussianText('Start: {0}', { 'Start:': 'Начните:' }), true);
  assert.equal(hasRussianText('Start: {0}', {}), false);
  assert.ok(filledLabels('Step {0} · {1}').includes('Step 1 · Requirements in Git'));
});

await test('the renderers that run in the browser are the ones of the lesson bundle', async () => {
  const folder = 'docs/pages/sdlc-development/guides/';
  const { metafile } = await build({
    entryPoints: [`${folder}guide-data.ts`],
    bundle: true,
    write: false,
    metafile: true,
    logLevel: 'silent',
  });
  const inBundle = Object.values(metafile.outputs)
    .flatMap(({ inputs }) => Object.entries(inputs))
    .filter(([path, { bytesInOutput }]) => bytesInOutput > 0 && path.includes('/renderer/'))
    .map(([path]) => path.slice(`${folder}renderer/`.length));
  assert.deepEqual([...BROWSER_RENDERERS].sort(), inBundle.sort());
});

await test('a script finds its Hebrew text in the shared catalog, not in the one of another page', () => {
  const file = 'docs/pages/sdlc-development/route-strip/selfcheck.ts';
  assert.equal(withoutHebrew({ file, text: 'Route complete' }), false);
  // This phrase is only in the catalog of the page of the analysis.
  assert.equal(
    withoutHebrew({
      file,
      text: 'Choose Step 6 by your situation: a new product, an existing one, or both.',
    }),
    true,
  );
});
