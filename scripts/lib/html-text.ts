/**
 * Text of our own HTML for checks and generated pages: tags, comments and whole elements are dropped,
 * character references are decoded. Not a sanitizer: never feed it a stranger's markup to publish.
 */

/** Repeats the replacement until nothing matches: one pass over `<!-<!-- a -->- b -->` would leave a new comment. */
const removeAll = (text: string, pattern: RegExp, gap: string): string => {
  let current = text;
  let previous: string;
  do {
    previous = current;
    current = current.replace(pattern, gap);
  } while (current !== previous);
  return current;
};

/** `gap` replaces every tag: a space keeps the words of neighbouring blocks apart. */
export const withoutTags = (html: string, gap = ''): string => removeAll(html, /<[^>]*>/gu, gap);

export const withoutComments = (html: string, gap = ''): string =>
  removeAll(html, /<!--[^]*?-->/gu, gap);

/** Drops the named elements with their content, as in `withoutElements(html, ['script', 'style'])`. */
export const withoutElements = (html: string, names: readonly string[], gap = ''): string =>
  removeAll(html, new RegExp(`<(${names.join('|')})\\b[^>]*>[^]*?</\\1\\s*>`, 'giu'), gap);

/** Content of every element with this name, in page order. */
export const elementBodies = (html: string, name: string): string[] =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>([^]*?)</${name}\\s*>`, 'giu'))].map(
    ([, body]) => body!,
  );

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  laquo: '«',
  raquo: '»',
  mdash: '—',
  ndash: '–',
};

/** One pass: `&amp;lt;` is the text `&lt;`, not a tag bracket. An unknown name stays as written. */
export const decodeEntities = (value: string): string =>
  value.replace(
    /&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/giu,
    (whole, dec?: string, hex?: string, name?: string) =>
      dec !== undefined || hex !== undefined
        ? String.fromCodePoint(Number.parseInt((dec ?? hex)!, dec === undefined ? 16 : 10))
        : (ENTITIES[name!.toLowerCase()] ?? whole),
  );
