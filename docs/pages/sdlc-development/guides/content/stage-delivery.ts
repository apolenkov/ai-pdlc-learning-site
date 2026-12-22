import { archiveStep } from './stage-delivery-archive.ts';
import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as entrySteps } from './stage-delivery-step-entry.ts';
import { steps as preparationSteps } from './stage-delivery-step-preparation.ts';
import { steps as modelCodeSteps } from './stage-delivery-step-model-code.ts';
import { steps as modelReviewSteps } from './stage-delivery-step-model-review.ts';
import { steps as peopleReviewSteps } from './stage-delivery-step-people-review.ts';
import { steps as mergeSteps } from './stage-delivery-step-merge.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['delivery'].title,
  rationale:
    '<p>Problem: the developer received requirements secondhand, as an attachment to a task, or in an old Word document, and did not know for certain what had been agreed. Goal: take the accepted change from Git and OpenSpec and run the implementation from its task list. People and the model read the same files, so the result is checked against the agreed requirements, and archiving updates the main spec.</p>',
  summary:
    'Start with the accepted limit-credit-amount change from step 5 “Product context” or the kit provided by the organizer. The developer implements and checks the code; the analyst confirms the scenarios. This is the development stage and a separate workshop after the analysis course.',
  output:
    'Code and tests are merged into main of the code fork; the accepted change, verified completion statuses in tasks.md and the archive are in main of the requirements fork. The archive updated the credit-calculator main specification.',
  check: [
    {
      id: 'code-merged-sha',
      text: 'Are the code and tests merged into the code fork’s main branch, and do the local and remote SHA values match?',
    },
    {
      id: 'scenarios-linked-checks',
      text: 'Is each final scenario linked to an actual check, and have the developer and analyst confirmed the result?',
    },
    {
      id: 'tasks-confirmed-merged',
      text: 'Are the task statuses in tasks.md confirmed by checks and merged into main of the requirements fork?',
    },
    {
      id: 'archive-updated',
      text: 'Did the archive update openspec/specs/credit-calculator/spec.md and save the change to openspec/changes/archive/?',
    },
    {
      id: 'main-spec-matches',
      text: 'Does the main specification match the accepted change, and are upstream main and the pinned service version preserved?',
    },
  ],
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
  next: 'testing',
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
