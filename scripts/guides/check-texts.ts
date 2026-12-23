import type { LearnerGuide } from '../learner-guide-types.ts';

/** Self-check texts without the permanent names; tests and contracts keep checking the prose. */
export const checkTexts = (guide: Pick<LearnerGuide, 'check'>): string[] =>
  guide.check.map(({ text }) => text);
