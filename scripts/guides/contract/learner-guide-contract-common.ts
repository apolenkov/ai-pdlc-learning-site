import assert from 'node:assert/strict';

import type { LearnerStep } from '../../learner-guide-types.ts';

/** Fields whose strings stay raw commands and documents, never prose. */
const RAW_COPY_KEYS = ['advanced', 'prompt', 'content', 'src', 'href', 'source'];

/** Replace nonbreaking spaces outside <pre> and <code> blocks. */
const normalizeProse = (value: string): string =>
  value
    .split(/(<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>)/giu)
    .map((part) => (/^<(?:pre|code)\b/iu.test(part) ? part : part.replace(/[\u00a0\u202f]/gu, ' ')))
    .join('');

const normalizeProseValue = (value: string, key: string): string =>
  RAW_COPY_KEYS.includes(key) ? value : normalizeProse(value);

/** Rewrite every string of an object in place, naming the field each value lives under. */
const replaceNestedValues = (value: object): void => {
  for (const [name, item] of Object.entries(value))
    Reflect.set(value, name, semanticCopy(item, name));
};

/** Normalize nonbreaking spaces in prose while keeping raw commands and documents unchanged. */
export const semanticCopy = (value: unknown, key = ''): unknown => {
  if (typeof value === 'string') return normalizeProseValue(value, key);
  if (Array.isArray(value)) return value.map((item) => semanticCopy(item, key));
  if (value && typeof value === 'object') replaceNestedValues(value);
  return value;
};

/** VS Code 1.141.0: the palette command is "Git: Clone"; the Welcome link is "Clone Git Repository...". */
export const assertVsCodeCloneNames = (text: string, message: string): void => {
  assert.match(
    text,
    /<strong>Git: Clone<\/strong>/u,
    `${message}: palette name must be exactly "Git: Clone" as a whole element`,
  );
  assert.match(
    text,
    /<strong>Clone Git Repository\.\.\.<\/strong>/u,
    `${message}: Welcome link must be exactly "Clone Git Repository..." as a whole element`,
  );
};

/** A pattern, not a string: the Russian edition translates the strings of this module. */
export const namesForkButton = (action: string): boolean =>
  /<strong>\s*Fork\s*<\/strong>/u.test(action);

export const prose = (value: unknown): string => JSON.stringify(value).replaceAll('\\n', '\n');
export const leafTexts = (value: unknown): string[] => {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(leafTexts);
  if (value && typeof value === 'object') return Object.values(value).flatMap(leafTexts);
  return [];
};
export const examples = (step: LearnerStep): string =>
  [step.example, ...(step.examples ?? [])].map((example) => example?.content ?? '').join('\n');
/** Visible explanations remain part of the same step's mandatory route. */
export const visibleStepText = (step: LearnerStep): string =>
  [step.why ?? '', ...step.actions, step.result].join('\n');
/** Secondary help lives in existing fields, outside the numbered actions. */
export const stepDisclosures = (step: LearnerStep): string[] =>
  [
    ...`${step.trouble}\n${step.advanced ?? ''}`.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/gu),
  ].map(([html]) => html);

export const collapsedAction = (action: string): boolean => {
  const opening = /^<details\b[^>]*>/u.exec(action.trimStart())?.[0] ?? '';
  return opening.startsWith('<details') && !/\bopen\b/u.test(opening);
};
