import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  htmlTokens,
  isClosingTag,
  tagName,
} from '../../../docs/pages/sdlc-development/guides/renderer/text/html-text.ts';
import type { SiteEntry } from '../bilingual/bilingual-routes.ts';
import { findTranslation, normalizeTranslationText, type TranslationDictionary } from '../core.ts';
import { loadCatalog, sourceCatalog } from '../edition/catalogs.ts';
import { rewriteScriptText } from '../edition/script-literals.ts';
import { isCourseSource } from '../edition/source.ts';
import { hebrewCatalog } from '../hebrew/catalogs.ts';
import { hebrewDynamicText } from '../hebrew/text/dynamic-text.ts';
import { rewriteTextRuns } from '../text-runs.ts';
import { KEPT_IN_HEBREW, KEPT_ON_PAGES, PARTS_OF_LABELS, SCRIPT_CODE } from './kept-in-english.ts';

export type Locale = 'ru' | 'he';

const OWN_LETTERS = { ru: /\p{Script=Cyrillic}/u, he: /\p{Script=Hebrew}/u } as const;
const ENGLISH = /[A-Za-z]{2,}/u;
/** `content` of these meta elements is text; the others hold addresses, sizes and codes. */
const TEXT_META =
  /\b(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"/u;
/** These attributes name an element or a state. */
const ARIA_CODES =
  /\saria-(?:labelledby|describedby|controls|owns|current|live|hidden|haspopup|expanded|pressed)="[^"]*"/gu;
/** Text that names its own language, such as a link of the language menu: a tag with `lang`, its text, the closing tag. */
const isOtherLanguage = (tokens: readonly string[], at: number, locale: Locale): boolean => {
  const [open = '', , close = ''] = tokens.slice(at, at + 3);
  const language = /\slang="(\w+)"/u.exec(open)?.[1];
  return (
    language !== undefined &&
    language !== locale &&
    isClosingTag(close) &&
    tagName(close) === tagName(open)
  );
};

/** A place where a long name may continue on the next line: the name stays one string. */
const isLineBreakPlace = (token: string): boolean => tagName(token) === 'wbr';
/** Marks of the reading direction are not a part of a name. */
const DIRECTION_MARKS = /[\u200e\u200f\u2066-\u2069]/gu;

/** Visible strings of a built page without a letter of its language. */
export const englishOnPage = (html: string, locale: Locale): string[] => {
  const found = new Set<string>();
  const tokens = htmlTokens(html);
  const visible = tokens
    .filter(
      (_token, index) => ![0, 1, 2].some((back) => isOtherLanguage(tokens, index - back, locale)),
    )
    .filter((token) => !isLineBreakPlace(token))
    .filter((token) => tagName(token) !== 'meta' || TEXT_META.test(token))
    .map((token) => (token.startsWith('<') ? token.replace(ARIA_CODES, '') : token))
    .join('');
  // Code is the same in every edition, unless the Russian catalog has a text for it.
  rewriteTextRuns(visible, ({ kind, source }) => {
    if (kind === 'code') return undefined;
    const text = normalizeTranslationText(source.replace(DIRECTION_MARKS, ''));
    if (ENGLISH.test(text) && !OWN_LETTERS[locale].test(text)) found.add(text);
    return undefined;
  });
  return [...found];
};

const ROOT = resolve(import.meta.dirname, '../../..');
const SITE = 'docs/pages/sdlc-development/';
/** A word such as `click` or `is-current` is a value for the code, not text. */
const ONE_CODE_WORD = /^[^A-Z\s]\S*$/u;

const RENDERER = `${SITE}guides/renderer/`;
/** The build runs the other modules of this folder, so their text is in the pages; a test compares the list with the bundle. */
export const BROWSER_RENDERERS: ReadonlySet<string> = new Set([
  'figures/figures.ts',
  'figures/screenshot-dialog.ts',
  'page/mode-switch.ts',
  'page/toc-current.ts',
  'text/copy-buttons.ts',
  'text/name-breaks.ts',
]);

export type ScriptText = Readonly<{ file: string; text: string }>;

/** Strings of the scripts that run in the browser, `{0}` for an expression; lesson texts are in the HTML. */
export const browserScriptTexts = (): ScriptText[] =>
  readdirSync(resolve(ROOT, SITE), { recursive: true, encoding: 'utf8' })
    .map((name) => SITE + name.replaceAll('\\', '/'))
    .filter(
      (file) =>
        /\.[jt]s$/u.test(file) &&
        isCourseSource(resolve(ROOT, file)) &&
        !file.includes('/guides/content/') &&
        (!file.includes('/guides/renderer/') || BROWSER_RENDERERS.has(file.slice(RENDERER.length))),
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

/** The browser translator of a page has the shared catalog and the one of that page, as the source file has in Russian. */
export const withoutHebrew = ({ file, text }: ScriptText): boolean => {
  if (PARTS_OF_LABELS.has(text)) return false;
  const dictionary = hebrewCatalog(sourceCatalog(file), ROOT);
  const lookup = (phrase: string): string | undefined => findTranslation(phrase, dictionary);
  // The deck shows the title of a slide note only after this word.
  const isTranslated = (label: string): boolean =>
    [label, `Talk: ${label}`].some(
      (whole) => (lookup(whole) ?? hebrewDynamicText(whole, lookup)) !== undefined,
    );
  return !filledLabels(text).some(isTranslated);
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
  return [
    ...(ru === undefined
      ? []
      : [...onPages(editionPages(entries, ru), 'ru'), ...inScripts('ru', withoutRussian)]),
    ...(he === undefined
      ? []
      : [...onPages(editionPages(entries, he), 'he'), ...inScripts('he', withoutHebrew)]),
  ];
};

/** Stops the build: a page with a gap in its translation is not published. */
export const assertTranslated = (entries: readonly SiteEntry[], folders: EditionFolders): void => {
  const missing = untranslatedText(entries, folders);
  if (missing.length > 0)
    throw new Error(
      `No translation for ${missing.length} strings. Add them to data/i18n, or a name to scripts/i18n/source-text/kept-in-english.ts:\n${missing.join('\n')}`,
    );
};
