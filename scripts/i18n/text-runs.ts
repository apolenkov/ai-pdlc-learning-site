/** One piece of visible text in an HTML fragment: a text node, a presentation attribute, a marked literal block or plain code. */
export interface TextRun {
  readonly kind: 'text' | 'attribute' | 'block' | 'code';
  /** The text as the fragment writes it, entities included. */
  readonly source: string;
  /** Quote of the attribute value. */
  readonly quote?: string;
  /** Text of an SVG `<text>` element. */
  readonly svgText: boolean;
  /** A `<code>` element follows this text. */
  readonly beforeCode: boolean;
}

export type RewriteTextRun = (run: TextRun) => string | undefined;

const PROTECTED_ELEMENTS = new Set(['code', 'pre', 'script', 'style', 'textarea']);
const SILENT_ELEMENTS = new Set(['script', 'style', 'textarea']);
const TOKENS = /<!--[\s\S]*?-->|<![^>]*>|<[^>]*>|[^<]+|</gu;
const TRANSLATABLE_ATTRIBUTE = /^(?:alt|title|content|placeholder|data-label|aria-.*)$/u;
const ATTRIBUTE_PATTERN = /(\s+)([^\s=/>]+)(\s*=\s*)(?:"([^"]*)"|'([^']*)'|[^\s>]+)/gu;
const MARKED_PRE = /\bdata-i18n-pre=["'](?:prompt|template)["']/iu;
const MARKED_CODE = /\bdata-i18n-inline=["']prompt["']/iu;

interface State {
  /** Open protected elements; inside a marked literal they do not count. */
  protectedDepth: number;
  silent: number;
  markedPre: number;
  markedCode: number;
  svg: number;
  svgText: number;
}

const rewriteAttributeMatch = (match: readonly string[], rewrite: RewriteTextRun): string => {
  const [whole = '', before = '', name = '', equals = '', double, single] = match;
  const source = double ?? single;
  if (source === undefined || !TRANSLATABLE_ATTRIBUTE.test(name)) return whole;
  const quote = double === undefined ? "'" : '"';
  const run = { kind: 'attribute', source, quote, svgText: false, beforeCode: false } as const;
  const replaced = rewrite(run);
  if (replaced === undefined) return whole;
  return `${before}${name}${equals}${quote}${replaced}${quote}`;
};

const rewriteAttributes = (tag: string, rewrite: RewriteTextRun): string => {
  const match = /^(<\/?[A-Za-z][^\s/>]*)([\s\S]*?)(\/?>)$/u.exec(tag);
  if (!match) return tag;
  const [, open = '', attributes = '', close = ''] = match;
  const result = attributes.replace(ATTRIBUTE_PATTERN, (...args: string[]) =>
    rewriteAttributeMatch(args, rewrite),
  );
  return open + result + close;
};

const decrement = (value: number): number => (value > 0 ? value - 1 : value);

const isPlainProtected = (state: State): boolean =>
  state.protectedDepth > 0 && state.markedPre === 0 && state.markedCode === 0;

const isClosingMarked = (name: string, state: State): boolean => {
  if (name === 'pre' && state.markedPre > 0) {
    state.markedPre -= 1;
    return true;
  }
  if (name === 'code' && state.markedCode > 0) {
    state.markedCode -= 1;
    return true;
  }
  return false;
};

const closeProtected = (name: string, state: State): void => {
  if (!PROTECTED_ELEMENTS.has(name)) return;
  if (isClosingMarked(name, state)) return;
  if (isPlainProtected(state)) state.protectedDepth -= 1;
};

const closeElement = (name: string, state: State): void => {
  if (SILENT_ELEMENTS.has(name)) state.silent = decrement(state.silent);
  if (name === 'text') state.svgText = decrement(state.svgText);
  if (name === 'svg') state.svg = decrement(state.svg);
  closeProtected(name, state);
};

const trackSvg = (name: string, selfClosing: boolean, state: State): void => {
  if (selfClosing) return;
  if (name === 'svg') state.svg += 1;
  else if (name === 'text' && state.svg > 0) state.svgText += 1;
};

const trackMarkedProtected = (name: string, tag: string, state: State): boolean => {
  if (name === 'pre' && MARKED_PRE.test(tag)) {
    state.markedPre += 1;
    return true;
  }
  if (name === 'code' && MARKED_CODE.test(tag) && state.markedPre === 0) {
    state.markedCode += 1;
    return true;
  }
  return false;
};

const trackProtected = (name: string, tag: string, state: State): void => {
  if (trackMarkedProtected(name, tag, state)) return;
  if (state.markedPre === 0 && state.markedCode === 0) state.protectedDepth += 1;
};

const openElement = (name: string, tag: string, state: State): void => {
  const selfClosing = /\/>\s*$/u.test(tag);
  trackSvg(name, selfClosing, state);
  if (!PROTECTED_ELEMENTS.has(name)) return;
  if (SILENT_ELEMENTS.has(name) && !selfClosing) state.silent += 1;
  trackProtected(name, tag, state);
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

interface TokenPlace {
  readonly tokens: string[];
  readonly index: number;
}
interface RunEnv {
  readonly state: State;
  readonly rewrite: RewriteTextRun;
}
interface TokenStep {
  readonly next: number;
  readonly replace?: string;
  readonly unmarkPre?: boolean;
}

const textStep = (place: TokenPlace, env: RunEnv): TokenStep => {
  const next = place.index + 1;
  if (env.state.silent > 0) return { next };
  const token = place.tokens[place.index] ?? '';
  const replaced = env.rewrite({
    kind: env.state.protectedDepth > 0 ? 'code' : 'text',
    source: token,
    svgText: env.state.svgText > 0,
    beforeCode: /^<code\b/iu.test(place.tokens[place.index + 1] ?? ''),
  });
  return replaced === undefined ? { next } : { next, replace: replaced };
};

const markedPreStep = (place: TokenPlace, env: RunEnv): TokenStep => {
  const end = rewriteMarkedPre(place.tokens, place.index, env.rewrite);
  if (end > place.index) return { next: end + 1, unmarkPre: true };
  return { next: place.index + 1 };
};

const isMarkedPreOpen = (name: string, token: string, hidden: boolean): boolean =>
  name === 'pre' && MARKED_PRE.test(token) && !hidden;

const openTokenStep = (place: TokenPlace, env: RunEnv, name: string): TokenStep => {
  const token = place.tokens[place.index] ?? '';
  const hidden = env.state.protectedDepth > 0;
  openElement(name, token, env.state);
  if (isMarkedPreOpen(name, token, hidden)) return markedPreStep(place, env);
  if (!hidden && !PROTECTED_ELEMENTS.has(name))
    return { next: place.index + 1, replace: rewriteAttributes(token, env.rewrite) };
  return { next: place.index + 1 };
};

const rewriteToken = (place: TokenPlace, env: RunEnv): TokenStep => {
  const token = place.tokens[place.index] ?? '';
  if (token.startsWith('<!')) return { next: place.index + 1 };
  if (!token.startsWith('<') || token === '<') return textStep(place, env);
  const name = /^<\/?([A-Za-z][\w:-]*)/u.exec(token)?.[1]?.toLowerCase();
  if (!name) return { next: place.index + 1 };
  if (token.startsWith('</')) {
    closeElement(name, env.state);
    return { next: place.index + 1 };
  }
  return openTokenStep(place, env, name);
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
  const env: RunEnv = { state, rewrite };
  for (let index = 0; index < tokens.length;) {
    const step = rewriteToken({ tokens, index }, env);
    if (step.replace !== undefined) tokens[index] = step.replace;
    if (step.unmarkPre) state.markedPre -= 1;
    index = step.next;
  }
  return tokens.join('');
};
