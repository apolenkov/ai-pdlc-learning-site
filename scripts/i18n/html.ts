import { attachHebrewPrefix, localizeHebrewText, type TranslationDictionary } from './core.ts';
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
  return leading + escaped + trailing;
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

/** Translate visible text runs and safe presentation attributes in HTML. */
export const translateHtml = (
  html: string,
  locale: string,
  dictionary: TranslationDictionary,
  onUse?: (key: string) => void,
): string => {
  if (Object.keys(dictionary).length === 0) return html;
  const lookup = phraseLookup(dictionary, onUse);
  return rewriteTextRuns(html, (run) => {
    const found = lookup(run.source);
    if (locale === 'he') return hebrewRun(run, found);
    return found === undefined ? undefined : placeTranslation(run, found);
  });
};
