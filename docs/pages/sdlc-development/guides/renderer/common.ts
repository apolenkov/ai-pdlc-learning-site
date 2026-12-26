import type { GuideId, LearnerStep } from '../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../course-names.json' with { type: 'json' };

const INTENT_COURSE_TITLE = 'Intent and plan';

export type RouteGroup = 'prep' | 'practice' | 'after' | 'check';
export const GROUP_WORDS: Record<RouteGroup, string> = {
  prep: 'Preparation',
  practice: 'Practice',
  after: 'Development',
  check: 'Testing and release',
};

/** Group word for an unnumbered step; preparation is the legacy default without a group. */
export const groupWord = (group?: string): string =>
  group === 'prep' || group === 'practice' || group === 'after' || group === 'check'
    ? GROUP_WORDS[group]
    : GROUP_WORDS.prep;

/** Steps of the intent course always carry the course name; every other step renders as before. */
export const routeLabel = (
  step: { number: string; title: string; course?: string; group?: string },
  short = false,
): string => {
  if (step.course === 'intent' && step.number)
    return `${INTENT_COURSE_TITLE} · Step ${step.number} · ${step.title}`;
  return `${step.number ? `${short ? '' : 'Step '}${step.number}` : groupWord(step.group)}\u00a0· ${step.title}`;
};
// Textual reference to a course step: number and name in quotes, e.g. `2 “Review and agree”`.
// The case of "step" comes from the preposition in the sentence; navigation keeps routeLabel.
export const stepRefLabel = (step: { number: string; title: string; group?: string }): string =>
  `${step.number ? step.number : groupWord(step.group)}\u00a0“${step.title}”`;

export const modelIcon = `<svg class="model-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 8V4H9M2 12v4m20-4v4"/><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M8 13v2m8-2v2m-7 2h6"/></svg>`;
export const list = (items: readonly string[]): string =>
  `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;

// Russian plural: the form is chosen by the last two digits (11-19: many) and the last digit (1: one, 2-4: few).
const FORM_TAIL_MODULO = 100;
const LAST_DIGIT_MODULO = 10;
const TEEN_TAIL_MIN = 10;
const TEEN_TAIL_MAX = 20;
const FEW_DIGIT_MAX = 5;

const isTeenTail = (tail: number): boolean => tail > TEEN_TAIL_MIN && tail < TEEN_TAIL_MAX;
const isFewDigit = (last: number): boolean => last > 1 && last < FEW_DIGIT_MAX;

/** English plural: the one form for a single item, the other form for everything else. */
const englishForm = (count: number, one: string, few: string): string => (count === 1 ? one : few);

/** Slavic plural: many for teens and 5-0, one for 1, few for 2-4. */
const slavicForm = (tail: number, last: number, forms: readonly string[]): string => {
  if (isTeenTail(tail)) return forms[2] ?? '';
  if (last === 1) return forms[0] ?? '';
  return isFewDigit(last) ? (forms[1] ?? '') : (forms[2] ?? '');
};

/**
 * A count with its noun: `#` is the number, the forms are split by `|`. English has two forms, one and
 * many; a Russian translation has three, so that 21, 22 and 25 read correctly.
 */
export const countOf = (count: number, forms: string): string => {
  const parts = forms.split('|');
  const [one = '', few = ''] = parts;
  const tail = Math.abs(count) % FORM_TAIL_MODULO;
  const last = tail % LAST_DIGIT_MODULO;
  const form =
    parts[2] === undefined ? englishForm(count, one, few) : slavicForm(tail, last, parts);
  return form.replace('#', String(count));
};
export const escapeHtml = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const stepAnchor = (item: LearnerStep, index: number): string =>
  item.anchor ?? `step-${String(index + 1).padStart(2, '0')}`;

export const isGuideId = (id: string): id is GuideId =>
  id !== 'metarepo' && Object.hasOwn(courseNames.guides, id);

export const guideInfo = (id: string): (typeof courseNames.guides)[GuideId] => {
  if (id === 'metarepo') return courseNames.guides.metarepo;
  if (!isGuideId(id)) throw new Error(`Unknown course guide: ${id}`);
  return courseNames.guides[id];
};
