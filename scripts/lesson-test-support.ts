import assert from 'node:assert/strict';

import { loadEnglishDictionary, translateHtml } from './i18n/html.ts';
import { hebrewDictionary } from './i18n/hebrew/catalogs.ts';
import {
  decodeHtml,
  fullPreBlocks,
  visibleProse,
  visibleWordCount,
  type GuideShape,
} from './lesson-contract-common.ts';

export { decodeHtml, fullPreBlocks, visibleProse, visibleWordCount };

export type LessonDictionaries = {
  en: Readonly<Record<string, string>>;
  he: Readonly<Record<string, string>>;
};

/** English and Hebrew dictionaries of one guide page, exactly as the build loads them. */
export const lessonDictionaries = (
  page: string,
  catalogs: readonly string[],
): LessonDictionaries => ({
  en: loadEnglishDictionary([...catalogs, 'shared-ui']),
  he: hebrewDictionary(page, process.cwd()),
});

/** Render the guide page in the requested language with its page dictionary. */
export const translateLessonHtml = (
  html: string,
  locale: 'en' | 'he',
  dictionaries: LessonDictionaries,
): string => translateHtml(html, locale, dictionaries[locale]);

export type SabotageCase = [name: string, mutate: (guide: GuideShape) => void];

/** Every mutation of the lesson source must be rejected by its contract check. */
export const assertSabotageRejected = (
  base: GuideShape,
  cases: readonly SabotageCase[],
  check: (guide: GuideShape) => void,
): void => {
  for (const [name, mutate] of cases) {
    const broken = structuredClone(base);
    mutate(broken);
    assert.throws(() => check(broken), assert.AssertionError, name);
  }
};
