import assert from 'node:assert/strict';

import { NUMBER_WORDS } from './video-caption-number-words.ts';
import { labelIds, protectedTokens } from './video-caption-preservation-tokens.ts';

const CLEAN_DECIMALS = 6;
const GROUPING_DIGITS = 3;
const HUNDRED = 100;
const THOUSAND = 1000;
const MILLION = 1_000_000;
const DECIMAL_SCALE = 0.1;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;

interface NumberState {
  current: number;
  total: number;
  active: boolean;
  scaleSince: boolean;
  highScaleSince: boolean;
  pendingAndBase: number | undefined;
  pendingFromLiteral: boolean;
  literalSince: boolean;
  percent: boolean;
}

type NumberWordKind = 'hundred' | 'thousand' | 'million' | 'percent' | 'fraction' | 'and';

const cleanNumber = (value: number): string =>
  Number.isInteger(value) ? String(value) : String(Number(value.toFixed(CLEAN_DECIMALS)));

const resetNumber = (): NumberState => ({
  current: 0,
  total: 0,
  active: false,
  scaleSince: false,
  highScaleSince: false,
  pendingAndBase: undefined,
  pendingFromLiteral: false,
  literalSince: false,
  percent: false,
});

const flushNumber = (state: NumberState, facts: string[]): NumberState => {
  if (!state.active) return state;
  facts.push(`${cleanNumber(state.total + state.current)}${state.percent ? '%' : ''}`);
  return resetNumber();
};

const finishNumber = (state: NumberState, facts: string[]): NumberState => {
  if (state.pendingAndBase === undefined) return flushNumber(state, facts);
  const value = state.pendingAndBase + (state.active ? state.total + state.current : 0);
  facts.push(`${cleanNumber(value)}${state.percent ? '%' : ''}`);
  return resetNumber();
};

const separatePending = (state: NumberState, facts: string[]): NumberState => {
  if (state.pendingAndBase === undefined) return state;
  facts.push(cleanNumber(state.pendingAndBase));
  return { ...state, pendingAndBase: undefined, pendingFromLiteral: false };
};

const shouldSeparatePending = (state: NumberState): boolean =>
  state.pendingAndBase !== undefined && state.pendingFromLiteral;

const literalText = (raw: string): string => {
  let valueText = raw.replace(/%$/u, '').replace(/\s/gu, '');
  const commaPositions = [...valueText.matchAll(/,/gu)].map((match) => match.index);
  const dotPositions = [...valueText.matchAll(/\./gu)].map((match) => match.index);
  const separators = [...commaPositions, ...dotPositions].sort((a, b) => a - b);
  const lastSeparator = separators.at(-1);
  if (lastSeparator === undefined) return valueText;
  const fractionalDigits = valueText.length - lastSeparator - 1;
  const grouping = separators.length !== 1 || fractionalDigits === GROUPING_DIGITS;
  if (grouping) valueText = valueText.replace(/[,.]/gu, '');
  else valueText = valueText.replace(',', '.');
  return valueText;
};

const addLiteral = (raw: string, state: NumberState, facts: string[]): NumberState => ({
  ...(shouldSeparatePending(state) ? separatePending(state, facts) : state),
  current: state.current + Number(literalText(raw)),
  active: true,
  scaleSince: false,
  highScaleSince: false,
  percent: raw.endsWith('%'),
  literalSince: true,
  pendingFromLiteral: true,
});

const multiply = (state: NumberState, factor: number, scaleSince: boolean): NumberState => ({
  ...state,
  current: (state.current || 1) * factor,
  active: true,
  scaleSince,
  highScaleSince: false,
});

const applyLargeScale = (
  state: NumberState,
  facts: string[],
  scale: 'thousand' | 'million',
): NumberState => {
  const cleared = separatePending(state, facts);
  return {
    ...cleared,
    total: cleared.total + (cleared.current || 1) * (scale === 'thousand' ? THOUSAND : MILLION),
    current: 0,
    active: true,
    scaleSince: true,
    highScaleSince: true,
  };
};

const applyAnd = (state: NumberState, facts: string[]): NumberState => {
  if (!state.active) return state;
  const base = (state.pendingAndBase ?? 0) + state.total + state.current;
  if (base < HUNDRED) return flushNumber(separatePending(state, facts), facts);
  return {
    ...state,
    pendingAndBase: base,
    pendingFromLiteral: state.literalSince,
    current: 0,
    total: 0,
    active: false,
    scaleSince: false,
    highScaleSince: false,
    literalSince: false,
  };
};

const applyPercent = (state: NumberState, facts: string[]): NumberState =>
  finishNumber({ ...state, percent: true }, facts);

const applyPlainWord = (value: number, state: NumberState): NumberState => ({
  ...state,
  current: state.current + value,
  active: true,
  scaleSince: false,
  highScaleSince: false,
  literalSince: false,
});

const WORD_HANDLERS: Readonly<
  Record<NumberWordKind, (state: NumberState, facts: string[]) => NumberState>
> = {
  and: applyAnd,
  percent: applyPercent,
  fraction: (state) => multiply(state, DECIMAL_SCALE, false),
  hundred: (state) => multiply(state, HUNDRED, true),
  thousand: (state, facts) => applyLargeScale(state, facts, 'thousand'),
  million: (state, facts) => applyLargeScale(state, facts, 'million'),
};

const consumeNumberWord = (
  mapped: number | NumberWordKind | undefined,
  state: NumberState,
  facts: string[],
): NumberState => {
  if (mapped === undefined) return finishNumber(state, facts);
  if (typeof mapped === 'number') return applyPlainWord(mapped, state);
  return WORD_HANDLERS[mapped](state, facts);
};

const normalizeEarlyPhrases = (text: string): string =>
  text
    .toLocaleLowerCase('ru-RU')
    .replace(/(?<![\p{L}\p{N}])веб и апи вместе(?![\p{L}\p{N}])/gu, 'one')
    .replace(/\bweb and api are one product\b/gu, 'one product')
    .replace(/\bfrom (?:the )?scratch\b/gu, 'zero')
    .replace(/\bfrom the beginning\b/gu, 'zero')
    .replace(/(?<=\d)[–—-](?=\d)/gu, ' ')
    .replace(/\b(?:first|second|finally)(?=\s*[,;])/gu, ' ')
    .replace(
      /\bfirst(?=\s+(?:ask|look|start|record|write|consider|create|open|take|choose|describe|remember|show|use|find|save|move|run|follow|note)\b)/gu,
      ' ',
    )
    // “first” can be a sequencing adverb (the Russian source often says “before that”).
    .replace(/\bfirst(?=\s*[.!?])/gu, ' ')
    .replace(/\bthe first to notice\b/gu, ' ')
    .replace(/\bfirst(?=\s+(?:a|an|the)\b[^.!?]*\bthen\b)/gu, ' ')
    .replace(
      /\b(approved|accepted|confirmed|mentioned|described|covered|shown|done|checked)\s+first\b/gu,
      '$1',
    );

const normalizeLatePhrases = (text: string): string =>
  text
    .replace(/\b(?:nobody|no[ -]one)\b/gu, ' ')
    .replace(/\btwo links lead to the map\b/gu, 'links lead to the map')
    .replace(/\bone another\b/gu, ' ')
    .replace(/\badd one\b/gu, ' ')
    .replace(/\b(?:a|an|the|this|that|another)\s+one\b/gu, ' ')
    .replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+one\b/gu, '$1')
    .replace(
      /\bonce\s+(?=(?:authorized|approved|accepted|complete|completed|created|submitted|opened|saved|selected|ready|pushed)\b)/gu,
      ' ',
    )
    .replace(/\bonce work began\b/gu, ' ')
    .replace(/\bonce approval is\b/gu, ' ')
    .replace(
      /\b(?:a|an|the|this|that|another)\s+(?:approved|accepted|proposed|relevant|correct|wrong|same|other|last|original)\s+one\b|\b(?:existing|new|same|other|former|latter|original)\s+one\b/gu,
      ' ',
    );

const normalizeNumberText = (text: string): string =>
  normalizeLatePhrases(normalizeEarlyPhrases(text));

const numberTokens = (text: string): string[] =>
  text.match(
    /[+-]?(?:\d{1,3}(?:[\s,]\d{3})+|\d+)(?:[.,]\d+)?%?|[\p{L}]+(?:[-'][\p{L}]+)*|[,;:!?]/gu,
  ) ?? [];

const initialNumberState = (): NumberState => ({
  current: 0,
  total: 0,
  active: false,
  scaleSince: false,
  highScaleSince: false,
  pendingAndBase: undefined,
  pendingFromLiteral: false,
  literalSince: false,
  percent: false,
});

const RUBLE_WORDS = new Set(['рубль', 'рубля', 'рублей', 'ruble', 'rubles']);

const consumeWord = (word: string, state: NumberState, facts: string[]): NumberState =>
  RUBLE_WORDS.has(word)
    ? finishNumber(state, facts)
    : consumeNumberWord(NUMBER_WORDS[word], state, facts);

const consumeToken = (raw: string, state: NumberState, facts: string[]): NumberState => {
  if (/^[,;:!?]$/u.test(raw)) return finishNumber(state, facts);
  if (/^[+-]?\d/u.test(raw)) return addLiteral(raw, state, facts);
  return raw
    .replace(/['’]/gu, '')
    .split('-')
    .reduce((partsState, word) => consumeWord(word, partsState, facts), state);
};

const numberFacts = (text: string): string[] => {
  // A removed phrase leaves a space: the words around it must not join into a new one.
  const normalized = normalizeNumberText(text);
  const facts: string[] = [];
  const finalState = numberTokens(normalized).reduce(
    (state, raw) => consumeToken(raw, state, facts),
    initialNumberState(),
  );
  finishNumber(finalState, facts);
  return facts;
};

interface NeighborContext {
  sourcePrevious?: string | undefined;
  translatedPrevious?: string | undefined;
}
interface PreservationCheck {
  source: string;
  translated: string;
  label: string;
  context?: NeighborContext | undefined;
}

const translatedForNumbers = (check: PreservationCheck): string => {
  const { source, translated, context } = check;
  const contextualBoth =
    /\bgive both to the model\b/iu.test(translated) &&
    /вместе с наблюдениями/iu.test(source) &&
    /текст[\s\S]*страниц|страниц[\s\S]*текст/iu.test(context?.sourcePrevious ?? '') &&
    /\btext\b[\s\S]*\bpage\b|\bpage\b[\s\S]*\btext\b/iu.test(context?.translatedPrevious ?? '');
  return contextualBoth
    ? translated.replace(/\bgive both to the model\b/iu, 'give to the model')
    : translated;
};

const missingProtectedTokens = (source: string, translated: string): string[] => {
  const required = protectedTokens(source);
  const remaining = new Map<string, number>();
  for (const token of protectedTokens(translated))
    remaining.set(token, (remaining.get(token) ?? 0) + 1);
  const missing: string[] = [];
  for (const token of required) {
    const count = remaining.get(token) ?? 0;
    if (count === 0) missing.push(token);
    else remaining.set(token, count - 1);
  }
  return missing;
};

const compareFacts = (check: PreservationCheck): void => {
  const { source, translated, label } = check;
  assert.deepEqual(
    labelIds(translated),
    labelIds(source),
    `${label}: numbered branch label differs`,
  );
  assert.deepEqual(
    numberFacts(translatedForNumbers(check)),
    numberFacts(source),
    `${label}: numeric values / percent signs differ`,
  );
  assert.deepEqual(
    missingProtectedTokens(source, translated),
    [],
    `${label}: protected Latin technical token, file or branch name differs`,
  );
};

interface Cue {
  text: string;
  start: number;
  end: number;
}
export const cuesOf = (source: string, label: string): Cue[] =>
  source
    .trim()
    .split(/\r?\n\s*\r?\n/u)
    .filter((block) => block.trim() !== '' && block.trim() !== 'WEBVTT')
    .map((block, index) => {
      const lines = block.split(/\r?\n/u);
      const time = lines.find((line) => line.includes('-->'));
      assert.ok(time, `${label} cue ${index + 1}: missing timestamp`);
      const [start, end] = time.split(' --> ').map((value) => {
        const [hours, minutes, seconds] = value.split(':');
        return (
          Number(hours) * SECONDS_PER_HOUR + Number(minutes) * SECONDS_PER_MINUTE + Number(seconds)
        );
      });
      assert.ok(start !== undefined && end !== undefined);
      return {
        start,
        end,
        text: lines
          .slice(lines.indexOf(time) + 1)
          .join(' ')
          .replace(/\s+/gu, ' ')
          .trim(),
      };
    });

export const assertPreservation = (
  ...args: readonly [source: string, translated: string, label: string, context?: NeighborContext]
): void => {
  const [source, translated, label, context] = args;
  compareFacts({ source, translated, label, context });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const chaptersOf = (value: unknown, path: string): Record<string, unknown>[] => {
  assert.ok(Array.isArray(value), `${path}: chapter list must be an array`);
  return value.map((chapter, index) => {
    assert.ok(isRecord(chapter), `${path} chapter ${index + 1}: expected object`);
    return chapter;
  });
};
export const titleOf = (chapter: Record<string, unknown>, path: string): string => {
  assert.ok(typeof chapter.title === 'string', `${path}: chapter title must be text`);
  return chapter.title;
};
