import assert from 'node:assert/strict';

/** Body of the first `@media` block whose query matches `query`. */
export const mediaBlock = (css: string, query: RegExp): string => {
  for (const match of css.matchAll(/@media\s*(\([^{]+?)\s*\{/gu)) {
    if (!query.test(match[1]!)) continue;
    let depth = 1;
    let index = match.index + match[0].length;
    const start = index;
    while (index < css.length && depth > 0) {
      if (css[index] === '{') depth += 1;
      else if (css[index] === '}') depth -= 1;
      index += 1;
    }
    return css.slice(start, index - 1);
  }
  throw new Error(`no @media block for ${query}`);
};

/** Selector and body of the first rule matching `selector` inside a media block. */
export const rule = (block: string, selector: RegExp): { selector: string; body: string } => {
  const match = selector.exec(block);
  assert.ok(match, `no rule ${selector} in the media block`);
  const open = block.indexOf('{', match.index);
  const close = block.indexOf('}', open);
  return { selector: block.slice(match.index, open).trim(), body: block.slice(open + 1, close) };
};

export type CssRule = Readonly<{
  layer: string;
  selector: string;
  declarations: ReadonlyMap<string, string>;
  order: number;
  specificity: readonly [number, number, number];
}>;

export type CssElementState = Readonly<{
  tag: string;
  classes: readonly string[];
  attributes?: Readonly<Record<string, string>>;
  hover?: boolean;
  active?: boolean;
  focusVisible?: boolean;
  disabled?: boolean;
}>;

const IDENT = /^-?[A-Za-z_][\w-]*/u;

const readIdent = (text: string, start: number): string => IDENT.exec(text.slice(start))?.[0] ?? '';

const closingIndex = (text: string, openIndex: number, open: string, close: string): number => {
  let depth = 1;
  for (let index = openIndex + 1; index < text.length; index += 1) {
    if (text[index] === open) depth += 1;
    if (text[index] === close) depth -= 1;
    if (depth === 0) return index;
  }
  return text.length - 1;
};

const splitTopLevel = (text: string, delimiter: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth -= 1;
    else if (char === delimiter && depth === 0) {
      parts.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }
  const tail = text.slice(start).trim();
  if (tail) parts.push(tail);
  return parts.filter((part) => part.length > 0);
};

const colorFromShorthand = (value: string): string | undefined =>
  value.match(/var\([^)]*\)|transparent|#[0-9a-f]{3,8}/giu)?.at(-1);

const parseDeclarations = (body: string): ReadonlyMap<string, string> => {
  const declarations = new Map<string, string>();
  for (const declaration of splitTopLevel(body, ';')) {
    const colon = declaration.indexOf(':');
    if (colon <= 0) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration
      .slice(colon + 1)
      .trim()
      .replace(/\s*!important$/u, '')
      .trim();
    if (!property || !value) continue;
    if (property === 'background') declarations.set('background-color', value);
    else if (property === 'border' || property === 'outline') {
      const color = colorFromShorthand(value);
      if (color) declarations.set(`${property}-color`, color);
    } else declarations.set(property, value);
  }
  return declarations;
};

const compareSpecificity = (
  left: readonly [number, number, number],
  right: readonly [number, number, number],
): number => {
  for (let index = 0; index < 3; index += 1) {
    const leftPart = left[index] ?? 0;
    const rightPart = right[index] ?? 0;
    if (leftPart !== rightPart) return leftPart > rightPart ? 1 : -1;
  }
  return 0;
};

const pseudoSpecificity = (
  name: string,
  inside: string | undefined,
): readonly [number, number, number] => {
  if (inside === undefined) return [0, 1, 0];
  if (name === 'where') return [0, 0, 0];
  if (name !== 'not' && name !== 'is' && name !== 'has') return [0, 1, 0];
  let best: readonly [number, number, number] = [0, 0, 0];
  for (const part of splitTopLevel(inside, ',')) {
    const argument = selectorSpecificity(part);
    if (compareSpecificity(argument, best) > 0) best = argument;
  }
  return best;
};

/** Specificity of a selector, including the argument of `:not`, `:is` and `:has`; `:where` adds nothing. */
export function selectorSpecificity(selector: string): readonly [number, number, number] {
  let ids = 0;
  let classes = 0;
  let types = 0;
  const text = selector.trim();
  let index = 0;
  while (index < text.length) {
    const char = text[index] ?? '';
    if (char === '#') {
      ids += 1;
      index += 1 + readIdent(text, index + 1).length;
    } else if (char === '.') {
      classes += 1;
      index += 1 + readIdent(text, index + 1).length;
    } else if (char === '[') {
      classes += 1;
      index = closingIndex(text, index, '[', ']') + 1;
    } else if (char === ':') {
      if (text[index + 1] === ':') {
        types += 1;
        index += 2 + readIdent(text, index + 2).length;
        continue;
      }
      const name = readIdent(text, index + 1);
      const next = index + 1 + name.length;
      const open = text[next] === '(';
      const close = open ? closingIndex(text, next, '(', ')') : next;
      const inside = open ? text.slice(next + 1, close) : undefined;
      const [pseudoIds, pseudoClasses, pseudoTypes] = pseudoSpecificity(name, inside);
      ids += pseudoIds;
      classes += pseudoClasses;
      types += pseudoTypes;
      index = open ? close + 1 : next;
    } else if (char === '*') {
      index += 1;
    } else if (/[A-Za-z]/u.test(char)) {
      types += 1;
      index += readIdent(text, index).length;
    } else {
      index += 1;
    }
  }
  return [ids, classes, types];
}

const pseudoMatches = (name: string, state: CssElementState): boolean => {
  if (name === 'hover') return state.hover === true;
  if (name === 'active') return state.active === true;
  if (name === 'focus-visible') return state.focusVisible === true;
  if (name === 'disabled') return state.disabled === true;
  return false;
};

const parseAttribute = (text: string): readonly [string, string] | undefined => {
  const match = /^([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))$/u.exec(text.trim());
  if (!match) return undefined;
  return [match[1] ?? '', match[2] ?? match[3] ?? match[4] ?? ''];
};

const typeSelectorEnd = (text: string, state: CssElementState): number | undefined => {
  if (text[0] === '*') return 1;
  if (!/[A-Za-z]/u.test(text[0] ?? '')) return 0;
  const name = readIdent(text, 0);
  return name === state.tag ? name.length : undefined;
};

const classSelectorEnd = (
  text: string,
  index: number,
  state: CssElementState,
): number | undefined => {
  const name = readIdent(text, index + 1);
  if (!name || !state.classes.includes(name)) return undefined;
  return index + 1 + name.length;
};

const attributeSelectorEnd = (
  text: string,
  index: number,
  state: CssElementState,
): number | undefined => {
  const close = closingIndex(text, index, '[', ']');
  const attribute = parseAttribute(text.slice(index + 1, close));
  if (!attribute || state.attributes?.[attribute[0]] !== attribute[1]) return undefined;
  return close + 1;
};

const pseudoSelectorEnd = (
  text: string,
  index: number,
  state: CssElementState,
): number | undefined => {
  if (text[index + 1] === ':') return undefined;
  const name = readIdent(text, index + 1);
  if (!name) return undefined;
  const next = index + 1 + name.length;
  if (text[next] !== '(') return pseudoMatches(name, state) ? next : undefined;
  const close = closingIndex(text, next, '(', ')');
  const inside = text.slice(next + 1, close);
  const negated = splitTopLevel(inside, ',').some((part) => selectorMatches(part, state));
  return name === 'not' && !negated ? close + 1 : undefined;
};

/** Whether a single compound selector matches the described element; combinators and `:where` do not match. */
export function selectorMatches(selector: string, state: CssElementState): boolean {
  const text = selector.trim();
  const start = typeSelectorEnd(text, state);
  if (start === undefined) return false;
  let index: number = start;
  while (index < text.length) {
    const char = text[index] ?? '';
    const next =
      char === '.'
        ? classSelectorEnd(text, index, state)
        : char === '['
          ? attributeSelectorEnd(text, index, state)
          : char === ':'
            ? pseudoSelectorEnd(text, index, state)
            : undefined;
    if (next === undefined) return false;
    index = next;
  }
  return true;
}

type RuleSink = { rules: CssRule[]; order: number };

const skipSpace = (source: string, start: number): number => {
  let index = start;
  while (index < source.length && /\s/u.test(source[index] ?? '')) index += 1;
  return index;
};

const scanBoundary = (source: string, start: number): number => {
  let index = start;
  let parens = 0;
  let brackets = 0;
  while (index < source.length) {
    const char = source[index] ?? '';
    if (char === '(') parens += 1;
    else if (char === ')') parens -= 1;
    else if (char === '[') brackets += 1;
    else if (char === ']') brackets -= 1;
    else if (parens === 0 && brackets === 0 && (char === '{' || char === ';')) return index;
    index += 1;
  }
  return index;
};

const blockEnd = (source: string, openIndex: number): number => {
  let depth = 1;
  let index = openIndex + 1;
  while (index < source.length && depth > 0) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') depth -= 1;
    index += 1;
  }
  return index;
};

function parseRuleBlock(source: string, inheritedLayer: string, sink: RuleSink): void {
  let index = 0;
  while (index < source.length) {
    index = skipSpace(source, index);
    if (index >= source.length) break;
    const start = index;
    const boundary = scanBoundary(source, start);
    const prelude = source.slice(start, boundary).trim();
    if (boundary >= source.length) break;
    if (source[boundary] === ';') {
      index = boundary + 1;
      continue;
    }
    const end = blockEnd(source, boundary);
    const body = source.slice(boundary + 1, end - 1);
    index = end;
    parseStatement(prelude, body, inheritedLayer, sink);
  }
}

function parseStatement(
  prelude: string,
  body: string,
  inheritedLayer: string,
  sink: RuleSink,
): void {
  const layer = /^@layer\s+([\w.-]+)$/u.exec(prelude)?.[1];
  if (layer !== undefined) {
    parseRuleBlock(body, layer, sink);
    return;
  }
  if (prelude.startsWith('@')) {
    if (/^@(?:media|supports|container)\b/u.test(prelude))
      parseRuleBlock(body, inheritedLayer, sink);
    return;
  }
  for (const selector of splitTopLevel(prelude, ',')) {
    sink.rules.push({
      layer: inheritedLayer,
      selector,
      declarations: parseDeclarations(body),
      order: sink.order,
      specificity: selectorSpecificity(selector),
    });
    sink.order += 1;
  }
}

export const parseStyleRules = (
  css: string,
  options: Readonly<{ layer?: string; startOrder?: number }> = {},
): readonly CssRule[] => {
  const sink: RuleSink = { rules: [], order: options.startOrder ?? 0 };
  parseRuleBlock(css.replaceAll(/\/\*[^]*?\*\//gu, ''), options.layer ?? '', sink);
  return sink.rules;
};

const compareRank = (
  left: readonly [number, number, number, number, number],
  right: readonly [number, number, number, number, number],
): number => {
  for (let index = 0; index < 5; index += 1) {
    const leftPart = left[index] ?? 0;
    const rightPart = right[index] ?? 0;
    if (leftPart !== rightPart) return leftPart > rightPart ? 1 : -1;
  }
  return 0;
};

/** The winning rule for one property, ordered by cascade layers, specificity and source order. */
export const resolveStyleProperty = (
  rules: readonly CssRule[],
  state: CssElementState,
  property: string,
  layerOrder: readonly string[],
): CssRule | undefined => {
  let winner: CssRule | undefined;
  let winnerRank: readonly [number, number, number, number, number] | undefined;
  for (const rule of rules) {
    if (!rule.declarations.has(property) || !selectorMatches(rule.selector, state)) continue;
    const layerIndex = layerOrder.indexOf(rule.layer);
    const rank: readonly [number, number, number, number, number] = [
      layerIndex < 0 ? layerOrder.length : layerIndex,
      rule.specificity[0],
      rule.specificity[1],
      rule.specificity[2],
      rule.order,
    ];
    if (winnerRank === undefined || compareRank(rank, winnerRank) > 0) {
      winner = rule;
      winnerRank = rank;
    }
  }
  return winner;
};

export type ButtonStateName = 'rest' | 'hover' | 'active' | 'focus' | 'disabled';

export const buttonState = (
  kind: string,
  poster: boolean,
  state: ButtonStateName,
): CssElementState => {
  const classes = ['btn', `btn--${kind}`, ...(poster ? ['btn--poster'] : [])];
  if (state === 'hover') return { tag: 'a', classes, attributes: {}, hover: true };
  if (state === 'active') return { tag: 'a', classes, attributes: {}, active: true };
  if (state === 'focus') return { tag: 'a', classes, attributes: {}, focusVisible: true };
  if (state === 'disabled')
    return { tag: 'a', classes, attributes: { 'aria-disabled': 'true' }, disabled: true };
  return { tag: 'a', classes, attributes: {} };
};
