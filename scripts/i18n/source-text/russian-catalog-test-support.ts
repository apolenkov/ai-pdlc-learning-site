import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { normalizeTranslationText } from '../core.ts';
import { loadCatalog } from '../edition/catalogs.ts';
import { CONTEXT_MARK } from '../phrases.ts';
import { withEnglishNames } from './practice-names-test-support.ts';

const ROOT = resolve(import.meta.dirname, '../../..');

/** Names of the Russian catalogs, without the number of the part: the part folders name the catalog. */
export const RUSSIAN_CATALOGS: readonly string[] = [
  ...new Set(
    readdirSync(resolve(ROOT, 'data/i18n/ru'), { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.replace(/\/\d+\.json$/u, '').replaceAll('/', '-')),
  ),
].sort();

export type RussianPair = Readonly<{ catalog: string; english: string; russian: string }>;

/** Every English phrase with its Russian text, names of the exercises in English; the context of a key is not part of the phrase. */
export const russianPairs = (): RussianPair[] =>
  RUSSIAN_CATALOGS.flatMap((catalog) =>
    Object.entries(loadCatalog(ROOT, 'ru', catalog)).map(([key, russian]) => ({
      catalog,
      english: key.split(CONTEXT_MARK)[0] ?? key,
      russian: withEnglishNames(russian),
    })),
  );

const RUSSIAN_BY_PHRASE = new Map<string, Set<string>>();
for (const { english, russian } of russianPairs()) {
  const phrase = normalizeTranslationText(english);
  RUSSIAN_BY_PHRASE.set(phrase, (RUSSIAN_BY_PHRASE.get(phrase) ?? new Set()).add(russian));
}

/** Every Russian text of an English dictionary key; empty for a phrase that both languages share. */
export const russianTextsOf = (key: string): readonly string[] => [
  ...(RUSSIAN_BY_PHRASE.get(normalizeTranslationText(key.split(CONTEXT_MARK)[0] ?? key)) ?? []),
];

const CYRILLIC = /\p{Script=Cyrillic}/u;
/** A placeholder such as `<path>` and a comment at the end of a line are words for the reader. */
const withoutWords = (line: string): string =>
  line.replace(/<[^<>]+>/gu, '<>').replace(/\s+# .*$/u, ' #');

const isRussianLine = (english: string, russian: string): boolean => {
  if (english === russian || withoutWords(english) === withoutWords(russian)) return true;
  const parts = russian.trim().split(/\s{2,}/u);
  const sources = english.trim().split(/\s{2,}/u);
  return (
    parts.length === sources.length &&
    parts.every(
      (part, index) => part === sources[index] || russianTextsOf(sources[index]!).includes(part),
    )
  );
};

/** The code of a Russian page against the English one: only words that the catalogs translate may differ. */
export const isRussianCode = (english: string, russian: string): boolean => {
  if (CYRILLIC.test(english)) return false;
  const names = withEnglishNames(russian);
  const text = normalizeTranslationText(names);
  if (russianTextsOf(english).some((known) => normalizeTranslationText(known) === text))
    return true;
  const lines = names.split('\n');
  const sources = english.split('\n');
  return (
    lines.length === sources.length &&
    lines.every((line, index) => isRussianLine(sources[index]!, line))
  );
};
