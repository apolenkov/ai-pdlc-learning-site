export type TranslationDictionary = Readonly<Record<string, string>>;

const PROTECTED_TREE_KEYS =
  /^(?:command|code|path|url|href|src|id|anchor|slug|parameter|flag|placeholderValue)$/iu;

const ENTITIES: Readonly<Record<string, string>> = {
  nbsp: '\u00a0',
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
};

/** The text a browser shows for the character references used in the course sources. */
export const decodeHtmlEntities = (value: string): string =>
  value.replace(
    /&(?:#(\d+)|#x([\da-f]+)|(nbsp|amp|quot|apos|lt|gt));/giu,
    (_entity, decimal?: string, hexadecimal?: string, name?: string) =>
      name === undefined
        ? String.fromCodePoint(Number.parseInt((decimal ?? hexadecimal)!, decimal ? 10 : 16))
        : ENTITIES[name.toLowerCase()]!,
  );

/** Match source text independent of line breaks, indentation, or HTML non-breaking spaces. */
export const normalizeTranslationText = (value: string): string =>
  decodeHtmlEntities(value)
    .replace(/[\t\n\r \u00a0]+/gu, ' ')
    .trim()
    .normalize('NFC');

export const findTranslation = (
  value: string,
  dictionary: TranslationDictionary,
): string | undefined => {
  const key = normalizeTranslationText(value);
  return Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
};

/** Translate dynamic learner data without changing commands, paths, identifiers, or structure. */
export function translateTree<Value>(value: Value, dictionary: TranslationDictionary): Value;
export function translateTree(value: unknown, dictionary: TranslationDictionary): unknown {
  if (typeof value === 'string') return findTranslation(value, dictionary) ?? value;
  if (Array.isArray(value)) return value.map((item: unknown) => translateTree(item, dictionary));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        PROTECTED_TREE_KEYS.test(key) ? item : translateTree(item, dictionary),
      ]),
    );
  }
  return value;
}

const HEBREW_LETTERS = /[\u0590-\u05FF]/u;
const HEBREW_GROUPED_NUMBER = /(?<!\d)\d{1,3}(?: \d{3})+(?!\d)/gu;
const HEBREW_CONJUNCTION = /(^|[^\u05D0-\u05EA])ו-(?=\d)/gu;
const HEBREW_PREFIX_BEFORE_CODE =
  /(^|[^\u05D0-\u05EA])((?:כשה|ושה|וכה|ולה|ובה|וב|ול|וכ|ומ|וש|וה|שב|של(?=[-\u2010\u2011\u05be])|שמ|שכ|שה|כש|מב|מה|מכ|מל|מש|לכ|[בהוכלמש])[-\u2010\u2011\u05be]?)[ \t\r\n\u00a0]+$/u;

/** Hebrew numbers keep their digit groups together and the conjunction before a number stays attached. */
export const localizeHebrewText = (value: string, svgText = false): string => {
  let text = value
    .replace(HEBREW_GROUPED_NUMBER, (number) => number.replaceAll(' ', '\u00a0'))
    .replace(HEBREW_CONJUNCTION, '$1ו\u05be');
  if (svgText) {
    const leading = /^\s*/u.exec(text)?.[0] ?? '';
    const rest = text.slice(leading.length);
    if (rest && !rest.startsWith('\u200f')) {
      const decoded = normalizeTranslationText(rest);
      if (HEBREW_LETTERS.test(decoded)) {
        const firstLetter = /\p{L}/u.exec(decoded)?.[0];
        if (firstLetter === undefined || !HEBREW_LETTERS.test(firstLetter))
          text = `${leading}\u200f${rest}`;
      }
    }
  }
  return text;
};

/** Hebrew preposition before <code> stays attached to the code token instead of wrapping away from it. */
export const attachHebrewPrefix = (value: string): string =>
  value.replace(HEBREW_PREFIX_BEFORE_CODE, '$1$2');
