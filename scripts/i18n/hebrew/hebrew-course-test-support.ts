/**
 * The text checks behind hebrew-course.test.ts: the phrase helpers compare a Hebrew catalog
 * text with its Russian and English originals. The tests read them from here.
 */
import { normalizeTranslationText } from '../core.ts';
import { CONTEXT_MARK } from '../phrases.ts';

// Match whole technical names, including CLI flags, filenames and directory separators.
// A group of adjacent Latin words in the original must occur as one phrase in Hebrew.
const latinWord = /(?:--?|[.@])?[A-Za-z][A-Za-z0-9]*(?:[./_+#-]+[A-Za-z0-9]+)*[+/]*/gu;
const latinTerms = (value: string): string[] =>
  [...value.matchAll(latinWord)].map(([term]) => term);
const protectedPhrases = (source: string): string[] => {
  const phrase = new RegExp(latinWord.source + '(?: ' + latinWord.source + ')*', 'gu');
  return [...source.matchAll(phrase)].map(([term]) => term);
};

const literalIdentifiers = (source: string): string[] =>
  [
    ...source.matchAll(
      /`([^`]+)`|(?:boundary-[bc]|other-boundary|draft\.txt|with(?:out)?-git|FR-\d+|Pull check|First version of intent|<(?:REPOSITORY_LINK|STEP_3_REQUEST_LINK)>)/gu,
    ),
  ].map(([match, code]) => code ?? match);

export const foreignCurrency = /₪|ש[״"']ח|(?<![א-ת])[בהלוכ]{0,2}שקל(?:ים|י)?(?![א-ת])/u;

export const numbers = (value: string): string[] =>
  (value.match(/\d+(?:[ \u00a0\u202f,]\d{3}(?!\d))*(?:[.,]\d+)?/gu) ?? [])
    .map((number) => number.replace(/[ \u00a0\u202f,](?=\d{3}(?:\D|$))/gu, '').replace(',', '.'))
    .sort();

/** The words of the first list that the second one has fewer times. */
const wordsOnlyIn = (words: readonly string[], other: readonly string[]): string[] => {
  const rest = [...other];
  return words.filter((word) => {
    const at = rest.indexOf(word);
    if (at !== -1) rest.splice(at, 1);
    return at === -1;
  });
};

/** Names and terms that Hebrew writes in Latin letters where the Russian text has a word of its own. */
const HEBREW_KEEPS = new Set(
  'Habr IT OpenCode OpenSpec SHA diff epic fork hash hooks registry store trace'.split(' '),
);

/** English is the original: Hebrew may add to the Latin words of the Russian text a kept name or a quoted text of the English one. */
const addedFromEnglish = (translated: string, english: string): string[] => {
  const phrase = english.split(CONTEXT_MARK)[0] ?? english;
  const quoted = [...translated.matchAll(/"([^"]+)"/gu)]
    .map(([, text = '']) => text)
    .filter((text) => phrase.includes(text));
  return [
    ...quoted.flatMap(latinTerms),
    ...latinTerms(phrase).filter((word) => HEBREW_KEEPS.has(word)),
  ];
};

/** The copied command line, or the Russian prose that must not stay in a Hebrew text. */
const missingProse = (source: string, translated: string, expectedSource: string): string[] => {
  if (
    /^Скопировать: (?:git|openspec|npm|cd|printf|mkdir|node|touch|if|New-Item|cat)\b/u.test(source)
  )
    return translated === 'העתקה: ' + source.slice('Скопировать: '.length)
      ? []
      : ['copied command'];
  const prose = literalIdentifiers(expectedSource).reduce(
    (value, id) => value.replaceAll(id, ''),
    translated,
  );
  return /\p{Script=Cyrillic}/u.test(prose) ? ['untranslated prose'] : [];
};

/** Latin words stand out only against Cyrillic, so the kept names and quoted English are allowed. */
const missingLatinTokens = (
  expectedSource: string,
  translated: string,
  english: string,
): string[] => {
  // A hyphen attaching a Russian or Hebrew prefix to a name is not a CLI flag.
  const sourceTerms = latinTerms(
    expectedSource.replace(/([\p{Script=Cyrillic}])[-־](?=[A-Za-z.@])/gu, '$1'),
  );
  const targetTerms = latinTerms(
    translated.replace(/([א-ת\p{Script=Cyrillic}])[-־](?=[A-Za-z.@])/gu, '$1'),
  );
  const allowed = wordsOnlyIn(addedFromEnglish(translated, english), sourceTerms);
  const foreign = wordsOnlyIn(wordsOnlyIn(targetTerms, sourceTerms), allowed);
  return wordsOnlyIn(sourceTerms, targetTerms).length > 0 || foreign.length > 0
    ? ['Latin tokens']
    : [];
};

/** The word for a terminal in Russian needs a Hebrew counterpart, and the counts must match. */
const missingTerminal = (source: string, translated: string): string[] => {
  const sourceTerminals = source.match(/терминал/giu) ?? [];
  const translatedTerminals = translated.match(/טרמינל|מסוף|קונסולה/gu) ?? [];
  const missing: string[] = [];
  if (/В терминале/iu.test(source) && translatedTerminals.length === 0) missing.push('terminal');
  if (translatedTerminals.length > sourceTerminals.length) missing.push('extra terminal label');
  return missing;
};

/** Hebrew keeps a ruble as a ruble and never takes a foreign currency. */
const missingCurrency = (source: string, translated: string): string[] => {
  const rubles = source.match(/₽|рубл[а-яё]*|руб\./giu) ?? [];
  const hebrewRubles = translated.match(/₽|רובל(?:ים)?/gu) ?? [];
  return foreignCurrency.test(translated) || hebrewRubles.length < rubles.length
    ? ['currency']
    : [];
};

export const missingTerms = (source: string, translated: string, english = ''): string[] => {
  // Catalog keys collapse whitespace, while copyable translations retain their line breaks.
  const normalized = normalizeTranslationText(translated);
  const expectedSource = source
    .replaceAll('<ССЫЛКА_НА_РЕПОЗИТОРИЙ>', '<REPOSITORY_LINK>')
    .replaceAll('<ССЫЛКА_НА_ЗАПРОС_ШАГА_3>', '<STEP_3_REQUEST_LINK>');
  const terms = [...protectedPhrases(expectedSource), ...literalIdentifiers(expectedSource)];
  const missing = [...new Set(terms)].filter((term) => {
    const expected = expectedSource.split(term).length - 1;
    return normalized.split(term).length - 1 < expected;
  });
  missing.push(...missingProse(source, translated, expectedSource));
  missing.push(...missingLatinTokens(expectedSource, translated, english));
  missing.push(...missingTerminal(source, translated));
  if (numbers(source).join('|') !== numbers(translated).join('|')) missing.push('numbers');
  missing.push(...missingCurrency(source, translated));
  return missing;
};

const fileNameOrFlag =
  /(?<![\w-])--[a-z][\w-]*|[\w./-]+\.(?:docx|html|json|md|ts|txt|ya?ml)\b|(?<![\w/])\/[a-z][\w:-]+/gu;
const isoDates = (value: string): string =>
  value.replace(/\b(\d{2})\.(\d{2})\.(\d{4})\b/gu, '$3-$2-$1');

/** Hebrew writes this number as a word: "in step 1" is "in the first step". */
const NUMBERS_IN_WORDS = new Set([
  'What the product includes and how to interpret its terminology. Read this in step 1.',
]);

/** Without a Russian text of the phrase only numbers, code and file names can be told from the English prose. */
export const missingEnglishLiterals = (key: string, translated: string): string[] => {
  const phrase = key.split(CONTEXT_MARK)[0] ?? key;
  const normalized = normalizeTranslationText(translated);
  const literals = [
    ...literalIdentifiers(phrase),
    ...[...phrase.matchAll(fileNameOrFlag)].map(([literal]) => literal),
  ];
  const missing = [...new Set(literals)].filter(
    (literal) => normalized.split(literal).length < phrase.split(literal).length,
  );
  if (
    !NUMBERS_IN_WORDS.has(phrase) &&
    numbers(isoDates(phrase)).join('|') !== numbers(isoDates(translated)).join('|')
  )
    missing.push('numbers');
  if (
    (translated.match(/[\p{Script=Cyrillic}-]+/gu) ?? []).some(
      (word) => word !== '-' && !phrase.includes(word),
    )
  )
    missing.push('untranslated prose');
  if (foreignCurrency.test(translated)) missing.push('currency');
  return missing;
};
