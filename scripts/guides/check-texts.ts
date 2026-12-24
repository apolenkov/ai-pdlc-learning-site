import type { LearnerGuide } from '../learner-guide-types.ts';

/** Self-check texts and their answers without the permanent names; tests and contracts keep checking the prose. */
export const checkTexts = (guide: Pick<LearnerGuide, 'check'>): string[] =>
  guide.check.flatMap(({ text, answer }) =>
    answer ? [text, answer.expected, answer.reason, answer.otherwise] : [text],
  );
