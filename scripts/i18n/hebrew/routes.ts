import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { build } from 'esbuild';

import type { SiteEntry } from '../bilingual/bilingual-routes.ts';
import { addLanguageSwitch } from '../bilingual/bilingual-ui.ts';
import { findTranslation } from '../core.ts';
import { translatePage } from '../page-dictionary.ts';
import { hasHebrewPage, hebrewDictionary } from './catalogs.ts';
import { hebrewDynamicText } from './text/dynamic-text.ts';
import { hebrewIntentTemplateEntries } from './text/intent-templates.ts';

const hebrewRuntimePath = 'he/hebrew-runtime.js';
const hebrewStylePath = 'he/hebrew.css';

const hebrewPageEntries = async (
  input: Readonly<{ source: string; path: string; root: string }>,
  chrome: (content: string) => string,
): Promise<SiteEntry[]> => {
  const catalog = hebrewDictionary(input.path, input.root);
  const { html, dictionary } = await translatePage(input.source, 'he', catalog, (value) =>
    hebrewDynamicText(value, (phrase) => findTranslation(phrase, catalog)),
  );
  const home = '../'.repeat(input.path.split('/').length - 1);
  const dataPath = 'course-translations/' + input.path.replace(/\.html$/u, '.js');
  const payload = JSON.stringify(dictionary).replaceAll('<', '\\u003c');
  // Where the first paint waits for the page script, it waits for the translation of its text too.
  const blocking = html.includes('blocking="render"') ? ' blocking="render"' : '';
  const tags = `<link rel="stylesheet" href="${home}hebrew.css"><script defer src="${home}${dataPath}"></script><script defer${blocking} src="${home}hebrew-runtime.js"></script>`;
  const page = chrome(html).replace('</head>', (end) => tags + end);
  return [
    { path: 'he/' + input.path, content: page },
    { path: 'he/' + dataPath, content: `window.courseHebrewDictionary=Object.freeze(${payload});` },
  ];
};

const hebrewSharedAssets = async (root: string): Promise<SiteEntry[]> => {
  const base = resolve(root, 'scripts/i18n/hebrew');
  const bundle = await build({
    entryPoints: [resolve(base, 'runtime.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    write: false,
    legalComments: 'none',
  });
  const [firstOutput] = bundle.outputFiles;
  if (firstOutput === undefined)
    throw new Error('The Hebrew runtime bundle produced no output file');
  return [
    { path: hebrewRuntimePath, content: firstOutput.text },
    { path: hebrewStylePath, content: await readFile(resolve(base, 'hebrew.css'), 'utf8') },
  ];
};

/** The Hebrew page source: the checked-in template, the built content or the file on disk. */
const hebrewPageSource = async (
  templates: ReadonlyMap<string, string>,
  entry: SiteEntry,
): Promise<string> =>
  templates.get(entry.path) ??
  ('content' in entry ? entry.content : await readFile(entry.from, 'utf8'));

/** The two entries of one English page: the Hebrew HTML and its dictionary script. */
const hebrewLocalizedFor = async (
  entry: SiteEntry,
  root: string,
  templates: ReadonlyMap<string, string>,
): Promise<SiteEntry[]> => {
  const path = entry.path;
  if (!path.endsWith('.html') || !hasHebrewPage(path, root)) return [];
  const home = '../'.repeat(path.split('/').length - 1);
  const source = await hebrewPageSource(templates, entry);
  return hebrewPageEntries({ source, path, root }, (page) =>
    addLanguageSwitch(page, path, 'he', home, home),
  );
};

/** Replace only Hebrew fallback routes for which the course has a checked-in catalog. */
export const addHebrewRoutes = async (
  bilingualEntries: SiteEntry[],
  english: readonly SiteEntry[],
  root: string,
  placeHtml: (html: string, relativeHome: string) => string,
): Promise<SiteEntry[]> => {
  const { sourcePages, downloads } = await hebrewIntentTemplateEntries(root, placeHtml);
  const templates = new Map(sourcePages.map(({ path, content }) => [path, content]));
  const byPath = new Map([...bilingualEntries, ...downloads].map((entry) => [entry.path, entry]));
  for (const entry of english) {
    for (const localized of await hebrewLocalizedFor(entry, root, templates))
      byPath.set(localized.path, localized);
  }
  return [...byPath.values(), ...(await hebrewSharedAssets(root))];
};
