import type { LearnerCheck, LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import { escapeHtml, stepAnchor } from '../common.ts';

/** The one folded block of the course for a worked answer, under an item or under the whole list. */
export const workedAnswer = (body: string): string =>
  `<details class="beginner-extra beginner-extra--secondary check-answer"><summary>Worked answer</summary><div class="beginner-extra__body">${body}</div></details>`;

const itemAnswer = (stage: LearnerGuide, { id, answer }: LearnerCheck): string => {
  if (!answer) return '';
  const step = stage.steps.find((item, index) => stepAnchor(item, index) === answer.section);
  if (!step) throw new Error(`Self-check ${id}: the lesson has no step ${answer.section}`);
  return workedAnswer(
    `<p><strong>Expected:</strong> ${answer.expected}</p><p><strong>Reason:</strong> ${answer.reason}</p><p><strong>If it differs:</strong> ${answer.otherwise}</p><p><a href="#${answer.section}">${escapeHtml(step.title)}</a></p>`,
  );
};

export const checkList = (stage: LearnerGuide): string =>
  `<ul class="check">${stage.check.map((item) => `<li data-check="${item.id}">${item.text}${itemAnswer(stage, item)}</li>`).join('')}</ul>`;
