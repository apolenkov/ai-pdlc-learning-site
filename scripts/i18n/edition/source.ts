import { existsSync } from 'node:fs';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MENU_LABELS } from '../../site/navigation/site-navigation-contract.ts';
import { PRIMARY_LOCALE, SUPPORTED_LOCALES } from '../bilingual/bilingual-locales.ts';
import type { TranslationDictionary } from '../core.ts';
import { CONTEXT_MARK, phraseLookup } from '../phrases.ts';
import { rewriteTextRuns } from '../text-runs.ts';
import { loadCatalog, sourceCatalog } from './catalogs.ts';
import { type RewriteRun, rewriteScriptText, translateScriptRun } from './script-literals.ts';

/*
 * The site is written in English. The Russian edition is the same source with its text replaced from
 * data/i18n/ru before anything reads it, so the page code runs unchanged for both languages.
 */
export const EDITION = 'ru';
const ROOT = resolve(fileURLToPath(import.meta.url), '../../../..');
const SITE = 'docs/pages/sdlc-development/';
/** Text of these modules is chosen by the page language while the page runs. */
const OWN_LANGUAGES = /\/guides\/assets\/video\/|^scripts\/i18n\//u;
const TEXT_SOURCE = /\.(?:html|json|js|ts)$/u;
/** Folders of the scripts that write pages; a helper of a test is not page text. */
const PAGE_WRITERS = /^scripts\/(?:guides|help-reference|maturity-content|site|video\/player)\//u;
const INLINE_SCRIPT = /(<script\b(?![^>]*\bsrc=)(?![^>]*json)[^>]*>)([\s\S]*?)(<\/script>)/giu;

const menuPhrases = new Set([
  ...MENU_LABELS,
  ...SUPPORTED_LOCALES.filter(({ code }) => code === PRIMARY_LOCALE).map(({ label }) => label),
]);
const basePhrase = (key: string): string => key.split(CONTEXT_MARK)[0] ?? key;
const sharedDictionary = loadCatalog(ROOT, EDITION, 'shared');
const menuDictionary: TranslationDictionary = Object.fromEntries(
  Object.entries(sharedDictionary).filter(([key]) => menuPhrases.has(basePhrase(key))),
);
const dictionaries = new Map<string, TranslationDictionary>();
/* Every page carries the shared menu; its page catalog overrides the menu phrases. */
const loadDictionary = (name: string): TranslationDictionary =>
  name === 'shared' ? sharedDictionary : { ...menuDictionary, ...loadCatalog(ROOT, EDITION, name) };
const dictionaryFor = (name: string): TranslationDictionary => {
  const known = dictionaries.get(name) ?? loadDictionary(name);
  dictionaries.set(name, known);
  return known;
};

const repositoryPath = (path: string): string => relative(ROOT, path).split(sep).join('/');

/** Course text lives in the site folder and in the scripts that write its pages. */
export const isCourseSource = (path: string): boolean => {
  const name = repositoryPath(path);
  return (
    TEXT_SOURCE.test(name) &&
    (name.startsWith(SITE) || PAGE_WRITERS.test(name)) &&
    !/\.test\.ts$|\.(?:ru|he)\.\w+$/u.test(name) &&
    !OWN_LANGUAGES.test(name)
  );
};

const rewriteHtml = (html: string, rewrite: RewriteRun): string =>
  rewriteTextRuns(
    html.replace(
      INLINE_SCRIPT,
      (_whole, open: string, code: string, close: string) =>
        open + rewriteScriptText(code, 'inline.js', rewrite) + close,
    ),
    (run) => rewrite(run, true),
  );

/** The source text with every phrase of its catalog replaced; `onUse` reports the used keys. */
const translateSource = (
  path: string,
  text: string,
  dictionary: TranslationDictionary,
  onUse?: (key: string) => void,
): string => {
  const has = (phrase: string): boolean => Object.hasOwn(dictionary, phrase);
  const rewrite = translateScriptRun(phraseLookup(dictionary, onUse), has, (phrase) => {
    if (has(phrase)) onUse?.(phrase);
    return has(phrase) ? dictionary[phrase] : undefined;
  });
  return extname(path) === '.html'
    ? rewriteHtml(text, rewrite)
    : rewriteScriptText(text, path, rewrite);
};

/** A course source as the Russian edition reads it. */
export const localizedSource = (path: string, text: string): string =>
  isCourseSource(path)
    ? translateSource(path, text, dictionaryFor(sourceCatalog(repositoryPath(path)))).replaceAll(
        '<html lang="en"',
        `<html lang="${EDITION}"`,
      )
    : text;

/** `intent.md` has its Russian text in `intent.ru.md`; a file without a pair serves every language. */
export const localizedFile = (path: string): string => {
  const extension = extname(path);
  if (!/^\.(?:md|svg|docx|html)$/u.test(extension)) return path;
  const pair = `${path.slice(0, -extension.length)}.${EDITION}${extension}`;
  return existsSync(pair) ? pair : path;
};
