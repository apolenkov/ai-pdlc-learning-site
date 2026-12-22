import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  attachHebrewPrefix,
  decodeHtmlEntities,
  findTranslation,
  localizeHebrewText,
  normalizeTranslationText,
  type TranslationDictionary,
} from './core.ts';

import { keepFlagsTogether } from '../../docs/pages/sdlc-development/guides/renderer/inline-code.ts';

export type { TranslationDictionary } from './core.ts';
export { normalizeTranslationText, translateTree } from './core.ts';

const CATALOG_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), '../../data/i18n/en');
const PROTECTED_ELEMENTS = new Set(['code', 'pre', 'script', 'style', 'textarea']);
const escapeText = (value: string): string =>
  value.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;');

const escapeAttribute = (value: string, quote: string): string => {
  const escaped = escapeText(value);
  return quote === '"' ? escaped.replace(/"/gu, '&quot;') : escaped.replace(/'/gu, '&#39;');
};

export type HtmlTranslationOptions = Readonly<{
  /** Text assembled around a translated part, which has no entry of its own. */
  dynamicText?: (value: string, dictionary: TranslationDictionary) => string | undefined;
  /** Collects the catalog keys this call applied. */
  used?: Set<string>;
}>;

type Translate = (value: string) => string | undefined;

const translatorFor =
  (dictionary: TranslationDictionary, { dynamicText, used }: HtmlTranslationOptions): Translate =>
  (value) => {
    const found = findTranslation(value, dictionary);
    if (found === undefined) return dynamicText?.(decodeHtmlEntities(value), dictionary);
    used?.add(normalizeTranslationText(value));
    return found;
  };

const translateAttribute = (attribute: string, translate: Translate, locale: string): string => {
  const match = /^(\s*)([^\s=]+)(\s*=\s*)(["'])([\s\S]*?)\4(\s*)$/u.exec(attribute);
  if (!match) return attribute;
  const [, before = '', name = '', equals = '', quote = '"', value = '', after = ''] = match;
  if (!(
    name === 'alt' ||
    name === 'title' ||
    name === 'content' ||
    name === 'placeholder' ||
    name === 'data-label' ||
    name.startsWith('aria-')
  ))
    return attribute;
  const found = translate(value);
  if (found === undefined) {
    if (locale !== 'he') return attribute;
    const localized = localizeHebrewText(value);
    if (localized === value) return attribute;
    return before + name + equals + quote + localized + quote + after;
  }
  const result = locale === 'he' ? localizeHebrewText(found) : found;
  return before + name + equals + quote + escapeAttribute(result, quote) + quote + after;
};

const translateTagAttributes = (tag: string, translate: Translate, locale: string): string => {
  const match = /^(<\/?[A-Za-z][^\s/>]*)([\s\S]*?)(\/?>)$/u.exec(tag);
  if (!match) return tag;
  const [, open = '', attributes = '', close = ''] = match;
  const result = attributes.replace(
    /\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gu,
    (attribute) => translateAttribute(attribute, translate, locale),
  );
  return open + result + close;
};

type HtmlTranslationState = {
  protectedDepth: number;
  translatablePreDepth: number;
  translatableInlineDepth: number;
  svgDepth: number;
  svgTextDepth: number;
  locale: string;
};

const translateTextToken = (
  token: string,
  translate: Translate,
  state: HtmlTranslationState,
): string => {
  if (state.protectedDepth > 0) return token;
  const found = translate(token);
  if (found === undefined)
    return state.locale === 'he' ? localizeHebrewText(token, state.svgTextDepth > 0) : token;
  const result = state.locale === 'he' ? localizeHebrewText(found, state.svgTextDepth > 0) : found;
  const leading = /^\s*/u.exec(token)?.[0] ?? '';
  const trailing = /\s*$/u.exec(token)?.[0] ?? '';
  return leading + escapeText(result) + trailing;
};

const closeProtectedTag = (name: string, token: string, state: HtmlTranslationState): string => {
  if (name === 'pre' && state.translatablePreDepth > 0) state.translatablePreDepth -= 1;
  else if (name === 'code' && state.translatableInlineDepth > 0) state.translatableInlineDepth -= 1;
  else if (
    PROTECTED_ELEMENTS.has(name) &&
    state.protectedDepth > 0 &&
    state.translatablePreDepth === 0 &&
    state.translatableInlineDepth === 0
  )
    state.protectedDepth -= 1;
  return token;
};

const openProtectedTag = (name: string, token: string, state: HtmlTranslationState): string => {
  const markedPre = name === 'pre' && /\bdata-i18n-pre=["'](?:prompt|template)["']/iu.test(token);
  const markedInline = name === 'code' && /\bdata-i18n-inline=["']prompt["']/iu.test(token);
  if (markedPre) state.translatablePreDepth += 1;
  else if (markedInline && state.translatablePreDepth === 0) state.translatableInlineDepth += 1;
  else if (state.translatablePreDepth === 0 && state.translatableInlineDepth === 0) {
    state.protectedDepth += 1;
  }
  return token;
};

const translateTagToken = (
  token: string,
  translate: Translate,
  state: HtmlTranslationState,
): string => {
  const name = /^<\/?([A-Za-z][\w:-]*)/u.exec(token)?.[1]?.toLowerCase();
  if (!name) return token;
  if (/^<\//u.test(token)) {
    if (name === 'text' && state.svgTextDepth > 0) state.svgTextDepth -= 1;
    if (name === 'svg' && state.svgDepth > 0) state.svgDepth -= 1;
    return closeProtectedTag(name, token, state);
  }
  const selfClosing = /\/>\s*$/u.test(token);
  if (name === 'svg' && !selfClosing) state.svgDepth += 1;
  else if (name === 'text' && state.svgDepth > 0 && !selfClosing) state.svgTextDepth += 1;
  if (PROTECTED_ELEMENTS.has(name)) return openProtectedTag(name, token, state);
  return state.protectedDepth > 0 &&
    state.translatablePreDepth === 0 &&
    state.translatableInlineDepth === 0
    ? token
    : translateTagAttributes(token, translate, state.locale);
};

const translateHtmlToken = (
  token: string,
  translate: Translate,
  state: HtmlTranslationState,
): string => {
  if (token.startsWith('<!--') || token.startsWith('<!')) return token;
  return token.startsWith('<')
    ? translateTagToken(token, translate, state)
    : translateTextToken(token, translate, state);
};

/** A no-wrap span around a flag splits a prompt into several text runs; its catalog entry holds the whole text. */
const FLAG_SPAN = /<span class="nobr-flag">([^<]*)<\/span>/gu;
const joinFlaggedPrompts = (html: string, translate: Translate): string =>
  html.replace(
    /(<code\b[^>]*\bdata-i18n-inline="prompt"[^>]*>)([\s\S]*?)(<\/code>)/gu,
    (whole, opening: string, body: string, closing: string) => {
      const plain = body.replace(FLAG_SPAN, '$1');
      return plain === body || translate(plain) === undefined ? whole : opening + plain + closing;
    },
  );

/** A translated prompt is plain text again: give its flags the no-wrap spans the source had. */
const PROMPT_BODY =
  /(<code\b[^>]*\bdata-i18n-inline="prompt"[^>]*>|<pre\b(?=[^>]*\bdata-i18n-pre=["'](?:prompt|template)["'])[^>]*>)([\s\S]*?)(<\/code>|<\/pre\s*>)/giu;
const restoreFlagSpans = (html: string): string =>
  html.replace(
    PROMPT_BODY,
    (_whole, opening: string, body: string, closing: string) =>
      opening + keepFlagsTogether(body.replace(FLAG_SPAN, '$1')) + closing,
  );

/** Translate visible text runs and safe presentation attributes in HTML. */
export const translateHtml = (
  html: string,
  locale: string,
  dictionary: TranslationDictionary,
  options: HtmlTranslationOptions = {},
): string => {
  if (locale === 'ru' || Object.keys(dictionary).length === 0) return html;

  const translate = translatorFor(dictionary, options);
  const translatedMarkedPre = joinFlaggedPrompts(html, translate).replace(
    /(<pre\b(?=[^>]*\bdata-i18n-pre=["'](?:prompt|template)["'])[^>]*>)([\s\S]*?)(<\/pre\s*>)/giu,
    (whole, opening: string, body: string, closing: string) => {
      const code = /^(<code\b[^>]*>)([\s\S]*?)(<\/code\s*>)$/iu.exec(body);
      const sourceText = (code?.[2] ?? body).replace(FLAG_SPAN, '$1');
      const found = translate(sourceText);
      if (found === undefined) {
        if (locale !== 'he') return whole;
        const localizedBody = body.replace(/<!--[\s\S]*?-->|<![^>]*>|<[^>]*>|[^<]+/gu, (token) =>
          token.startsWith('<') ? token : localizeHebrewText(token),
        );
        return localizedBody === body ? whole : `${opening}${localizedBody}${closing}`;
      }
      const targetText = locale === 'he' ? localizeHebrewText(found) : found;
      if (targetText === sourceText) return whole;
      const translatedBody = code
        ? `${code[1]}${escapeText(targetText)}${code[3]}`
        : escapeText(targetText);
      return `${opening}${translatedBody}${closing}`;
    },
  );

  const state: HtmlTranslationState = {
    protectedDepth: 0,
    translatablePreDepth: 0,
    translatableInlineDepth: 0,
    svgDepth: 0,
    svgTextDepth: 0,
    locale,
  };
  const tokens = translatedMarkedPre.match(/<!--[\s\S]*?-->|<![^>]*>|<[^>]*>|[^<]+/gu) ?? [];
  const translated = tokens
    .map((token, index) => {
      const result = translateHtmlToken(token, translate, state);
      const next = tokens[index + 1] ?? '';
      return locale === 'he' &&
        !token.startsWith('<') &&
        state.protectedDepth === 0 &&
        /^<code\b/iu.test(next)
        ? attachHebrewPrefix(result)
        : result;
    })
    .join('');
  return html.includes('<span class="nobr-flag">') ? restoreFlagSpans(translated) : translated;
};

/** Load and combine checked-in page dictionaries. */
export const loadEnglishDictionary = (catalogFiles?: readonly string[]): TranslationDictionary => {
  const dictionary: Record<string, string> = {};
  const owners = new Map<string, string>();
  const available = readdirSync(CATALOG_DIRECTORY).filter((name) => name.endsWith('.json'));
  const selected = catalogFiles
    ? catalogFiles.map((name) => (name.endsWith('.json') ? name : name + '.json'))
    : available;
  for (const filename of [...new Set(selected)].sort()) {
    if (!available.includes(filename)) throw new Error('Unknown translation catalog: ' + filename);
    const catalog = JSON.parse(
      readFileSync(resolve(CATALOG_DIRECTORY, filename), 'utf8'),
    ) as unknown;
    if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) {
      throw new TypeError('Translation catalog must be an object: ' + filename);
    }
    for (const [source, target] of Object.entries(catalog)) {
      if (typeof target !== 'string' || !target.trim()) {
        throw new TypeError('Translation must be a non-empty string: ' + filename + ': ' + source);
      }
      const key = normalizeTranslationText(source);
      const previous = dictionary[key];
      if (previous !== undefined && previous !== target) {
        const previousOwner = owners.get(key);
        if (filename === 'shared-ui.json' && previousOwner !== 'shared-ui.json') continue;
        if (previousOwner === 'shared-ui.json') {
          dictionary[key] = target;
          owners.set(key, filename);
          continue;
        }
        throw new Error('Conflicting translation for ' + JSON.stringify(key) + ' in ' + filename);
      }
      dictionary[key] = target;
      owners.set(key, filename);
    }
  }
  return dictionary;
};
