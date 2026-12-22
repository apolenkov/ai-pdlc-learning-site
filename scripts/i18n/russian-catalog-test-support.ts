import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadCatalog } from './edition/catalogs.ts';
import { normalizeTranslationText } from './core.ts';
import { CONTEXT_MARK } from './phrases.ts';

const ROOT = resolve(import.meta.dirname, '../..');

/** Names of the Russian catalogs, without the number of the part. */
export const RUSSIAN_CATALOGS: readonly string[] = [
  ...new Set(
    readdirSync(resolve(ROOT, 'data/i18n/ru'))
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.replace(/-\d+\.json$/u, '')),
  ),
].sort();

export type RussianPair = Readonly<{ catalog: string; english: string; russian: string }>;

/** Every English phrase with its Russian text; the context of a key is not part of the phrase. */
export const russianPairs = (): RussianPair[] =>
  RUSSIAN_CATALOGS.flatMap((catalog) =>
    Object.entries(loadCatalog(ROOT, 'ru', catalog)).map(([key, russian]) => ({
      catalog,
      english: key.split(CONTEXT_MARK)[0] ?? key,
      russian,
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
