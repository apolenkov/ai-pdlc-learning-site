import courseNames from '../../course-names.json' with { type: 'json' };
import type { GuideId, LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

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
export const list = (items: readonly string[]) =>
  `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
/**
 * A count with its noun: `#` is the number, the forms are split by `|`. English has two forms, one and
 * many; a Russian translation has three, so that 21, 22 and 25 read correctly.
 */
export const countOf = (count: number, forms: string): string => {
  const [one = '', few = '', many] = forms.split('|');
  const tail = Math.abs(count) % 100;
  const last = tail % 10;
  const english = count === 1 ? one : few;
  const slavic =
    tail > 10 && tail < 20 ? many : last === 1 ? one : last > 1 && last < 5 ? few : many;
  return (many === undefined ? english : (slavic ?? '')).replace('#', String(count));
};
export const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const stepAnchor = (item: LearnerStep, index: number) =>
  item.anchor ?? `step-${String(index + 1).padStart(2, '0')}`;

export const isGuideId = (id: string): id is GuideId =>
  id !== 'metarepo' && Object.hasOwn(courseNames.guides, id);

export const guideInfo = (id: string) => {
  if (id === 'metarepo') return courseNames.guides.metarepo;
  if (!isGuideId(id)) throw new Error(`Unknown course guide: ${id}`);
  return courseNames.guides[id];
};
