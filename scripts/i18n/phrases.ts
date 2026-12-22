import { normalizeTranslationText, type TranslationDictionary } from './core.ts';

/** Joins a phrase and the text before it: one English phrase may need several translations. */
export const CONTEXT_MARK = ' ⟵ ';
const CONTEXT_LENGTH = 48;

export type PhraseLookup = (source: string) => string | undefined;

const shorten = (phrase: string): string => phrase.slice(0, CONTEXT_LENGTH).trim();

/** Keys of a phrase from the most exact one: with two phrases before it, with one, on its own. */
const phraseKeys = (phrase: string, before: readonly string[]): readonly string[] => {
  const [last = '', previous = ''] = before;
  const near = `${phrase}${CONTEXT_MARK}${shorten(last)}`;
  return [`${near}${CONTEXT_MARK}${shorten(previous)}`, near, phrase];
};

/**
 * Look phrases up in reading order. A catalog key is the English phrase; where one phrase has several
 * translations, `phrase ⟵ text before it` names the exception.
 */
export const phraseLookup = (
  dictionary: TranslationDictionary,
  onUse: (key: string) => void = () => undefined,
): PhraseLookup => {
  let before: readonly string[] = [];
  return (source) => {
    const phrase = normalizeTranslationText(source);
    if (!/\p{L}/u.test(phrase)) return dictionary[phrase];
    const key = phraseKeys(phrase, before).find((name) => Object.hasOwn(dictionary, name));
    before = [phrase, before[0] ?? ''];
    if (key === undefined) return undefined;
    onUse(key);
    return dictionary[key];
  };
};
