import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeTranslationText, type TranslationDictionary } from '../core.ts';
import { loadCatalog } from '../edition/catalogs.ts';

// A catalog is <page path in lower case, / as ->-<part>.json. In `…-observed-2026-01.json` the year is in the
// page's own name (observed-2026.md) and 01 is the part number the loader requires, not a date in a path.
const directory = (root: string): string => join(root, 'data/i18n/he');
const stem = (page: string): string =>
  page
    .replace(/\.html$/u, '')
    .replaceAll('/', '-')
    .toLowerCase();

export const hasHebrewPage = (page: string, root: string): boolean =>
  existsSync(join(directory(root), stem(page) + '-01.json'));

/** Keys are kept as the text runs read them: without no-break spaces and line breaks. */
const loadPhrases = (root: string, name: string): TranslationDictionary =>
  Object.fromEntries(
    Object.entries(loadCatalog(root, 'he', name)).map(([source, value]) => {
      if (!value.trim()) throw new TypeError(`Empty Hebrew translation: ${name}: ${source}`);
      return [normalizeTranslationText(source), value];
    }),
  );

// A standalone forward arrow is its own text node. The back arrow is mirrored in hebrew.css instead:
// pages are translated at build time and again in the browser, so a pair here would cancel itself.
const STANDALONE_ARROW: TranslationDictionary = { '→': '←' };

export const hebrewSharedDictionary = (root: string): TranslationDictionary => ({
  ...STANDALONE_ARROW,
  ...loadPhrases(root, 'shared'),
});

/** The shared phrases and the ones of a catalog by its name. */
export const hebrewCatalog = (name: string, root: string): TranslationDictionary => ({
  ...hebrewSharedDictionary(root),
  ...loadPhrases(root, name),
});

export const hebrewDictionary = (page: string, root: string): TranslationDictionary =>
  hebrewCatalog(stem(page), root);
