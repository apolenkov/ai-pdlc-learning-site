import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { SiteEntry } from './bilingual-routes.ts';
import { findTranslation, normalizeTranslationText, type TranslationDictionary } from './core.ts';
import { loadCatalog, sourceCatalog } from './edition/catalogs.ts';
import { rewriteScriptText } from './edition/script-literals.ts';
import { isCourseSource } from './edition/source.ts';
import { hebrewDictionary } from './hebrew/catalogs.ts';
import { hebrewDynamicText } from './hebrew/dynamic-text.ts';
import { KEPT_IN_HEBREW, KEPT_ON_PAGES, PARTS_OF_LABELS, SCRIPT_CODE } from './kept-in-english.ts';
import { rewriteTextRuns } from './text-runs.ts';

export type Locale = 'ru' | 'he';

const OWN_LETTERS = { ru: /\p{Script=Cyrillic}/u, he: /\p{Script=Hebrew}/u } as const;
const ENGLISH = /[A-Za-z]{2,}/u;
/** `content` of these meta elements is text; the others hold addresses, sizes and codes. */
const TEXT_META =
  /\b(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"/u;
/** These attributes name an element or a state. */
const ARIA_CODES =
  /\saria-(?:labelledby|describedby|controls|owns|current|live|hidden|haspopup|expanded|pressed)="[^"]*"/gu;
/** Text that names its own language, such as a link of the language menu. */
const OTHER_LANGUAGE = /<(\w+)\b[^>]*\slang="(\w+)"[^>]*>[^<]*<\/\1>/gu;

/** Visible strings of a built page without a letter of its language. */
export const englishOnPage = (html: string, locale: Locale): string[] => {
  const found = new Set<string>();
  const visible = html
    .replace(/<meta\b[^>]*>/gu, (tag) => (TEXT_META.test(tag) ? tag : ''))
    .replace(ARIA_CODES, '')
    .replace(OTHER_LANGUAGE, (text, _name, language) => (language === locale ? text : ''));
  rewriteTextRuns(visible, ({ source }) => {
    const text = normalizeTranslationText(source);
    if (ENGLISH.test(text) && !OWN_LETTERS[locale].test(text)) found.add(text);
    return undefined;
  });
  return [...found];
};

const ROOT = resolve(import.meta.dirname, '../..');
const SITE = 'docs/pages/sdlc-development/';
/** A word such as `click` or `is-current` is a value for the code, not text. */
const ONE_CODE_WORD = /^[^A-Z\s]\S*$/u;

export type ScriptText = Readonly<{ file: string; text: string }>;

/** Strings of the scripts that run in the browser, `{0}` for an expression; lesson texts are in the HTML. */
export const browserScriptTexts = (): ScriptText[] =>
  readdirSync(resolve(ROOT, SITE), { recursive: true, encoding: 'utf8' })
    .map((name) => SITE + name.replaceAll('\\', '/'))
    .filter(
      (file) =>
        /\.[jt]s$/u.test(file) &&
        isCourseSource(resolve(ROOT, file)) &&
        !/\/guides\/(?:content|renderer)\//u.test(file),
    )
    .flatMap((file) => {
      const texts = new Set<string>();
      rewriteScriptText(readFileSync(resolve(ROOT, file), 'utf8'), file, ({ source }) => {
        const text = normalizeTranslationText(
          source.replace(/\uE000(\d+)\uE001/gu, (_whole, index: string) => `{${index}}`),
        );
        if (ENGLISH.test(text.replace(/\{\d+\}/gu, '')) && !ONE_CODE_WORD.test(text))
          texts.add(text);
        return undefined;
      });
      return [...texts].map((text) => ({ file, text }));
    });

/** The catalog has the whole string or every text between its expressions. */
export const hasRussianText = (text: string, dictionary: TranslationDictionary): boolean =>
  Object.hasOwn(dictionary, text) ||
  (/\{\d+\}/u.test(text) &&
    text
      .split(/\{\d+\}/u)
      .map(normalizeTranslationText)
      .every((part) => !ENGLISH.test(part) || Object.hasOwn(dictionary, part)));

/** Values an expression of a label can have: nothing, a number, a time, names of a lesson and a group, a duration. */
const SAMPLES = [
  '',
  '1',
  '4:05',
  'Requirements in Git',
  'Preparation',
  '≈ 54 min',
  'Three process maturity levels',
];

/** The string with a sample in place of every expression, in all combinations. */
export const filledLabels = (text: string): string[] => {
  const place = /\{\d+\}/u.exec(text)?.[0];
  return place === undefined
    ? [text]
    : SAMPLES.flatMap((sample) => filledLabels(text.replaceAll(place, sample)));
};

type LocalizedPage = Readonly<{ path: string; html: string }>;
/** Folder of an edition in the site; the team edition has one language and no folder. */
export type EditionFolders = Readonly<Partial<Record<Locale, string>>>;

export const editionPages = (entries: readonly SiteEntry[], folder: string): LocalizedPage[] =>
  entries.flatMap((entry) =>
    'content' in entry &&
    entry.path.startsWith(folder) &&
    entry.path.endsWith('.html') &&
    !entry.content.includes('http-equiv="refresh"')
      ? [{ path: entry.path, html: entry.content }]
      : [],
  );

const isKept = (text: string, locale: Locale): boolean =>
  KEPT_ON_PAGES.has(text) || (locale === 'he' && KEPT_IN_HEBREW.has(text));

const onPages = (pages: readonly LocalizedPage[], locale: Locale): string[] =>
  pages.flatMap(({ path, html }) =>
    englishOnPage(html, locale)
      .filter((text) => !isKept(text, locale))
      .map((text) => `${path}: ${text}`),
  );

const withoutRussian = ({ file, text }: ScriptText): boolean =>
  !hasRussianText(text, loadCatalog(ROOT, 'ru', sourceCatalog(file)));

/** The browser translator of a page has the catalog of that page, so a script may rely on any of them. */
const withoutHebrew = (pages: readonly string[]): ((script: ScriptText) => boolean) => {
  const dictionary: TranslationDictionary = Object.fromEntries(
    pages.flatMap((page) => Object.entries(hebrewDictionary(page, ROOT))),
  );
  const lookup = (phrase: string): string | undefined => findTranslation(phrase, dictionary);
  // The deck shows the title of a slide note only after this word.
  const isTranslated = (text: string): boolean =>
    [text, `Talk: ${text}`].some(
      (label) => (lookup(label) ?? hebrewDynamicText(label, lookup)) !== undefined,
    );
  return ({ text }) => !PARTS_OF_LABELS.has(text) && !filledLabels(text).some(isTranslated);
};

const inScripts = (locale: Locale, isMissing: (script: ScriptText) => boolean): string[] =>
  browserScriptTexts()
    .filter(
      (script) =>
        !SCRIPT_CODE.has(script.text) && !isKept(script.text, locale) && isMissing(script),
    )
    .map(({ file, text }) => `${locale}, ${file}: ${text}`);

/** Every visible string that a translated edition would show in English, as `file: string`. */
export const untranslatedText = (
  entries: readonly SiteEntry[],
  { ru, he }: EditionFolders,
): string[] => {
  const hebrew = he === undefined ? [] : editionPages(entries, he);
  return [
    ...(ru === undefined
      ? []
      : [...onPages(editionPages(entries, ru), 'ru'), ...inScripts('ru', withoutRussian)]),
    ...(he === undefined
      ? []
      : [
          ...onPages(hebrew, 'he'),
          ...inScripts('he', withoutHebrew(hebrew.map(({ path }) => path.slice(he.length)))),
        ]),
  ];
};

/** Stops the build: a page with a gap in its translation is not published. */
export const assertTranslated = (entries: readonly SiteEntry[], folders: EditionFolders): void => {
  const missing = untranslatedText(entries, folders);
  if (missing.length > 0)
    throw new Error(
      `No translation for ${missing.length} strings. Add them to data/i18n, or a name to scripts/i18n/kept-in-english.ts:\n${missing.join('\n')}`,
    );
};
