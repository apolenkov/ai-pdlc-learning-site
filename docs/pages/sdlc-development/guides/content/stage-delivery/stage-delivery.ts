import type { LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { courseStepLabel } from '../references.ts';
import { archiveStep } from './stage-delivery-archive.ts';
import { check } from './stage-delivery-check.ts';
import { steps as entrySteps } from './stage-delivery-step-entry.ts';
import { steps as mergeSteps } from './stage-delivery-step-merge.ts';
import { steps as modelCodeSteps } from './stage-delivery-step-model-code.ts';
import { steps as modelReviewSteps } from './stage-delivery-step-model-review.ts';
import { steps as peopleReviewSteps } from './stage-delivery-step-people-review.ts';
import { steps as preparationSteps } from './stage-delivery-step-preparation.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides.delivery.title,
  rationale:
    '<p>Problem: the developer received requirements secondhand, as an attachment to a task, or in an old Word document, and did not know for certain what had been agreed. Goal: take the accepted change from Git and OpenSpec and run the implementation from its task list. People and the model read the same files, so the result is checked against the agreed requirements, and archiving updates the main spec.</p>',
  summary:
    'Start with the accepted limit-credit-amount change from step 5 “Product context” or the kit provided by the organizer. The developer implements and checks the code; the analyst confirms the scenarios. This is the development stage and a separate workshop after the analysis course.',
  output:
    'Code and tests are merged into the personal stage-4-code-base branch of the code fork. The requirements fork holds the accepted change, verified task statuses and archive. The archive updated the credit-calculator main specification.',
  check,
  roles: [
    'Developer — owns the code, review, checks, commits, merge requests (Merge Request, MR), and the archive.',
    'Analyst — answers questions about what the scenarios mean, checks behavior, and verifies the main spec.',
    'Quality engineer (QA) — makes the testing decision.',
    'Tech lead — accepts the MR.',
    'Together — confirm the evidence before merging; analysis approval was already obtained in step 5 of the course.',
    'Model — writes the code; another model reviews it in a new read-only task. The model does not give approval.',
  ],
  tools: ['VS Code', 'Kilo Code', 'approved company model', 'Git', 'OpenSpec'],
  corporate:
    "Work in your personal forks of the requirements and the code. The code's origin points to upstream; the fork remote is used for pushing. Fork checks are local.",
  workaround: `If the accepted change from step ${courseStepLabel('5')} is not ready yet, get the verified kit and its accepted SHA from the organizer. Without an approved scope and a confirmed Store, implementation waits.`,
  steps: [
    ...entrySteps,
    ...preparationSteps,
    ...modelCodeSteps,
    ...modelReviewSteps,
    ...peopleReviewSteps,
    ...mergeSteps,
    archiveStep,
  ],
  learning: [
    'Implement the accepted scope and confirm the scenarios.',
    'Align the code and requirements by exact versions.',
    'Update the specification after the verified implementation.',
  ],
  application:
    'Implement the change according to the accepted requirements: code, scenario verification, and a main spec update. Completing the analysis does not by itself mean the code is done.',
};
