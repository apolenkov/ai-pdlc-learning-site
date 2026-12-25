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

const RADIX_DECIMAL = 10;
const RADIX_HEX = 16;

/** One whole character reference: a decimal or hex code point, or one of the six named entities. */
const decodeEntity = (entity: string): string => {
  const inner = entity.slice(1, -1);
  const named = ENTITIES[inner.toLowerCase()];
  if (named !== undefined) return named;
  const hex = inner[1] === 'x' || inner[1] === 'X';
  const digits = hex ? inner.slice(2) : inner.slice(1);
  return String.fromCodePoint(Number.parseInt(digits, hex ? RADIX_HEX : RADIX_DECIMAL));
};

/** The text a browser shows for the character references used in the course sources. */
export const decodeHtmlEntities = (value: string): string =>
  value.replace(/&(?:#\d+|#x[\da-f]+|(?:nbsp|amp|quot|apos|lt|gt));/giu, decodeEntity);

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

/** The RTL marker is needed when the text is Hebrew but starts with a Latin letter or a digit. */
const needsRtlMarker = (decoded: string): boolean => {
  if (!HEBREW_LETTERS.test(decoded)) return false;
  const firstLetter = /\p{L}/u.exec(decoded)?.[0];
  return firstLetter === undefined || !HEBREW_LETTERS.test(firstLetter);
};

/** Hebrew numbers keep their digit groups together and the conjunction before a number stays attached. */
export const localizeHebrewText = (value: string, svgText = false): string => {
  const grouped = value
    .replace(HEBREW_GROUPED_NUMBER, (number) => number.replaceAll(' ', '\u00a0'))
    .replace(HEBREW_CONJUNCTION, '$1ו\u05be');
  if (!svgText) return grouped;
  const leading = /^\s*/u.exec(grouped)?.[0] ?? '';
  const rest = grouped.slice(leading.length);
  if (!rest || rest.startsWith('\u200f')) return grouped;
  return needsRtlMarker(normalizeTranslationText(rest)) ? `${leading}\u200f${rest}` : grouped;
};

/** Hebrew preposition before <code> stays attached to the code token instead of wrapping away from it. */
export const attachHebrewPrefix = (value: string): string =>
  value.replace(HEBREW_PREFIX_BEFORE_CODE, '$1$2');
