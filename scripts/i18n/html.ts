import { keepFlagsTogether } from '../../docs/pages/sdlc-development/guides/renderer/text/inline-code.ts';
import {
  attachHebrewPrefix,
  decodeHtmlEntities,
  findTranslation,
  localizeHebrewText,
  type TranslationDictionary,
} from './core.ts';
import { phraseLookup } from './phrases.ts';
import { rewriteTextRuns, type TextRun } from './text-runs.ts';

export type { TranslationDictionary } from './core.ts';

const escapeText = (value: string): string =>
  value.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;');

/** Put a translation where the run was: the white space around a text node stays. */
export const placeTranslation = (run: TextRun, translation: string): string => {
  const escaped = escapeText(translation);
  if (run.kind === 'attribute')
    return run.quote === "'" ? escaped.replace(/'/gu, '&#39;') : escaped.replace(/"/gu, '&quot;');
  if (run.kind === 'block') return escaped;
  const leading = /^\s*/u.exec(run.source)?.[0] ?? '';
  const trailing = /\s*$/u.exec(run.source)?.[0] ?? '';
  // A long word may name the place where it can wrap.
  return leading + escaped.replaceAll('&lt;wbr&gt;', '<wbr>') + trailing;
};

const hebrewRun = (run: TextRun, found: string | undefined): string | undefined => {
  // A block without a translation keeps its markup: its text nodes come next, one by one.
  if (found === undefined && run.kind === 'block') return undefined;
  const text =
    found === undefined
      ? localizeHebrewText(run.source, run.svgText)
      : placeTranslation(run, localizeHebrewText(found, run.svgText));
  return run.beforeCode ? attachHebrewPrefix(text) : text;
};

export type HtmlTranslationOptions = Readonly<{
  /** Text assembled around a translated part, which has no entry of its own. */
  dynamicText?: (value: string) => string | undefined;
  /** Reports the catalog keys this call applied. */
  onUse?: (key: string) => void;
}>;

/** A no-wrap span around a flag splits a prompt into several text runs; its catalog entry holds the whole text. */
const FLAG_SPAN = /<span class="nobr-flag">([^<]*)<\/span>/gu;
const withoutFlagSpans = (html: string): string => html.replace(FLAG_SPAN, '$1');
const joinFlaggedPrompts = (html: string, dictionary: TranslationDictionary): string =>
  html.replace(
    /(<code\b[^>]*\bdata-i18n-inline="prompt"[^>]*>)([\s\S]*?)(<\/code>)/gu,
    (whole, opening: string, body: string, closing: string) => {
      const plain = withoutFlagSpans(body);
      return plain === body || findTranslation(plain, dictionary) === undefined
        ? whole
        : opening + plain + closing;
    },
  );

/** A translated prompt is plain text again: give its flags the no-wrap spans the source had. */
const PROMPT_BODY =
  /(<code\b[^>]*\bdata-i18n-inline="prompt"[^>]*>|<pre\b(?=[^>]*\bdata-i18n-pre=["'](?:prompt|template)["'])[^>]*>)([\s\S]*?)(<\/code>|<\/pre\s*>)/giu;
const restoreFlagSpans = (html: string): string =>
  html.replace(
    PROMPT_BODY,
    (_whole, opening: string, body: string, closing: string) =>
      opening + keepFlagsTogether(withoutFlagSpans(body)) + closing,
  );

/** Translate visible text runs and safe presentation attributes in HTML. */
export const translateHtml = (
  html: string,
  locale: string,
  dictionary: TranslationDictionary,
  { dynamicText, onUse }: HtmlTranslationOptions = {},
): string => {
  if (Object.keys(dictionary).length === 0) return html;
  const lookup = phraseLookup(dictionary, onUse);
  const translated = rewriteTextRuns(joinFlaggedPrompts(html, dictionary), (run) => {
    if (run.kind === 'code') return undefined;
    const found =
      lookup(run.kind === 'block' ? withoutFlagSpans(run.source) : run.source) ??
      dynamicText?.(decodeHtmlEntities(run.source));
    if (locale === 'he') return hebrewRun(run, found);
    return found === undefined ? undefined : placeTranslation(run, found);
  });
  return html.includes('<span class="nobr-flag">') ? restoreFlagSpans(translated) : translated;
};
