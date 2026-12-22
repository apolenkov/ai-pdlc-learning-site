/** One piece of visible text in an HTML fragment: a text node, a presentation attribute, a marked literal block or plain code. */
export type TextRun = Readonly<{
  kind: 'text' | 'attribute' | 'block' | 'code';
  /** The text as the fragment writes it, entities included. */
  source: string;
  /** Quote of the attribute value. */
  quote?: string;
  /** Text of an SVG `<text>` element. */
  svgText: boolean;
  /** A `<code>` element follows this text. */
  beforeCode: boolean;
}>;

export type RewriteTextRun = (run: TextRun) => string | undefined;

const PROTECTED_ELEMENTS = new Set(['code', 'pre', 'script', 'style', 'textarea']);
const SILENT_ELEMENTS = new Set(['script', 'style', 'textarea']);
const TOKENS = /<!--[\s\S]*?-->|<![^>]*>|<[^>]*>|[^<]+|</gu;
const TRANSLATABLE_ATTRIBUTE = /^(?:alt|title|content|placeholder|data-label|aria-.*)$/u;
const MARKED_PRE = /\bdata-i18n-pre=["'](?:prompt|template)["']/iu;
const MARKED_CODE = /\bdata-i18n-inline=["']prompt["']/iu;

type State = {
  /** Open protected elements; inside a marked literal they do not count. */
  protectedDepth: number;
  silent: number;
  markedPre: number;
  markedCode: number;
  svg: number;
  svgText: number;
};

const rewriteAttributes = (tag: string, rewrite: RewriteTextRun): string => {
  const match = /^(<\/?[A-Za-z][^\s/>]*)([\s\S]*?)(\/?>)$/u.exec(tag);
  if (!match) return tag;
  const [, open = '', attributes = '', close = ''] = match;
  const result = attributes.replace(
    /(\s+)([^\s=/>]+)(\s*=\s*)(?:"([^"]*)"|'([^']*)'|[^\s>]+)/gu,
    (whole, before: string, name: string, equals: string, double?: string, single?: string) => {
      const source = double ?? single;
      if (source === undefined || !TRANSLATABLE_ATTRIBUTE.test(name)) return whole;
      const quote = double === undefined ? "'" : '"';
      const run = { kind: 'attribute', source, quote, svgText: false, beforeCode: false } as const;
      const replaced = rewrite(run);
      return replaced === undefined
        ? whole
        : `${before}${name}${equals}${quote}${replaced}${quote}`;
    },
  );
  return open + result + close;
};

const closeElement = (name: string, state: State): void => {
  if (SILENT_ELEMENTS.has(name) && state.silent > 0) state.silent -= 1;
  if (name === 'text' && state.svgText > 0) state.svgText -= 1;
  if (name === 'svg' && state.svg > 0) state.svg -= 1;
  if (name === 'pre' && state.markedPre > 0) state.markedPre -= 1;
  else if (name === 'code' && state.markedCode > 0) state.markedCode -= 1;
  else if (
    PROTECTED_ELEMENTS.has(name) &&
    state.protectedDepth > 0 &&
    state.markedPre === 0 &&
    state.markedCode === 0
  )
    state.protectedDepth -= 1;
};

const openElement = (name: string, tag: string, state: State): void => {
  const selfClosing = /\/>\s*$/u.test(tag);
  if (name === 'svg' && !selfClosing) state.svg += 1;
  else if (name === 'text' && state.svg > 0 && !selfClosing) state.svgText += 1;
  if (!PROTECTED_ELEMENTS.has(name)) return;
  if (SILENT_ELEMENTS.has(name) && !selfClosing) state.silent += 1;
  if (name === 'pre' && MARKED_PRE.test(tag)) state.markedPre += 1;
  else if (name === 'code' && MARKED_CODE.test(tag) && state.markedPre === 0) state.markedCode += 1;
  else if (state.markedPre === 0 && state.markedCode === 0) state.protectedDepth += 1;
};

/** A marked `<pre>` is one block: its text, or the text of the `<code>` that fills it. */
const rewriteMarkedPre = (tokens: string[], at: number, rewrite: RewriteTextRun): number => {
  const end = tokens.findIndex((token, index) => index > at && /^<\/pre\s*>/iu.test(token));
  if (end < 0) return at;
  const wrapped =
    /^<code\b/iu.test(tokens[at + 1] ?? '') && /^<\/code/iu.test(tokens[end - 1] ?? '');
  const [from, to] = wrapped ? [at + 2, end - 1] : [at + 1, end];
  const source = tokens.slice(from, to).join('');
  const replaced = rewrite({ kind: 'block', source, svgText: false, beforeCode: false });
  if (replaced === undefined) return at;
  tokens.fill('', from, to);
  tokens[from] = replaced;
  return end;
};

/**
 * Pass every visible text run of an HTML fragment to `rewrite` in reading order and put its answer
 * back; `undefined` keeps the run. Scripts and styles are left alone; unmarked code comes as `code`.
 */
export const rewriteTextRuns = (html: string, rewrite: RewriteTextRun): string => {
  const tokens = html.match(TOKENS) ?? [];
  const state: State = {
    protectedDepth: 0,
    silent: 0,
    markedPre: 0,
    markedCode: 0,
    svg: 0,
    svgText: 0,
  };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token.startsWith('<!')) continue;
    if (!token.startsWith('<') || token === '<') {
      if (state.silent > 0) continue;
      const replaced = rewrite({
        kind: state.protectedDepth > 0 ? 'code' : 'text',
        source: token,
        svgText: state.svgText > 0,
        beforeCode: /^<code\b/iu.test(tokens[index + 1] ?? ''),
      });
      if (replaced !== undefined) tokens[index] = replaced;
      continue;
    }
    const name = /^<\/?([A-Za-z][\w:-]*)/u.exec(token)?.[1]?.toLowerCase();
    if (!name) continue;
    if (token.startsWith('</')) {
      closeElement(name, state);
      continue;
    }
    const hidden = state.protectedDepth > 0;
    openElement(name, token, state);
    if (name === 'pre' && MARKED_PRE.test(token) && !hidden) {
      const end = rewriteMarkedPre(tokens, index, rewrite);
      if (end > index) {
        state.markedPre -= 1;
        index = end;
      }
    } else if (!PROTECTED_ELEMENTS.has(name) && !hidden)
      tokens[index] = rewriteAttributes(token, rewrite);
  }
  return tokens.join('');
};
