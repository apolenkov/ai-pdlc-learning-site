import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as entrySteps } from './stage-2-entry.ts';
import { steps as draftSteps } from './stage-2-draft.ts';
import { steps as reviewSteps } from './stage-2-review.ts';

export const stage: LearnerGuide = {
  corporate:
    'Work in the approved corporate Git system. On the main route, continue in the same working copy, which is already linked to your fork on the server. Do not change the shared main.',
  workaround:
    'Keep both personal branches and the Merge Request (MR) in one corporate fork. Create the Merge Request within the fork and send the link to the organizer. Do not force-push, and do not move materials to another service.',
  title: courseNames.guides['2'].title,
  rationale:
    '<p>Problem: approvals happened in emails and document comments, and later it was unclear which version had been reviewed. Goal: review in a merge request — the product owner approves, the analyst and tech lead comment on the latest version. In GitLab, after an edit the previous approval does not cover the new version: before merging, the tech lead verifies that the latest version is approved, and the product owner approves it again.</p>',
  summary: `Input: your branch from step ${courseStepLabel('1')}. You check the model’s draft with five questions and fix what you find. The product owner gives one approval — “this is what I asked for”; the analyst reviews meaning and completeness in comments, and the tech lead reviews feasibility; the architect comments when the criteria apply or when there is a dispute. More: <a href="index.html#acceptance-rule">acceptance rule and merge request guide</a>.`,
  tools: ['Git', 'VS Code', 'Merge Request', 'Jira'],
  roles: [
    'The model prepares a draft; the analyst checks it against five questions and edits specification.md.',
    'The analyst and tech lead comment on the final version; the product owner gives one approval.',
    'The architect joins on triggers or a dispute; the decision is recorded in design.md.',
  ],
  steps: [...entrySteps, ...draftSteps, ...reviewSteps],
  output: `A cumulative specification.md with eight scenarios in the kept stage-2-reset branch. The request from the course step 2 branch into your course step 1 branch was merged after the latest version was approved. Source Control shows no changes. This accepted course step 2 result is the input to step ${courseStepLabel('3')}.`,
  check: [
    {
      id: 'continues-step-one',
      text: 'Course step 2 continues the published course step 1 branch in the same working copy; a separate late start is clearly marked.',
    },
    {
      id: 'draft-five-questions',
      text: 'The draft is checked against five questions: extras, gaps, numbers, contradictions and whether the accepted course step 1 requirements are preserved. Any errors found are fixed.',
    },
    {
      id: 'scenarios-preserved',
      text: 'The five course step 1 scenarios are kept; the reset added three scenarios without recalculation.',
    },
    {
      id: 'mr-targets-previous-branch',
      text: 'The Merge Request targets your previous personal course step 1 branch, not main.',
    },
    {
      id: 'approval-renewed',
      text: 'After the edits, the product owner renewed the approval, and the analyst and the tech lead resolved their threads.',
    },
    {
      id: 'merged-after-approval',
      text: 'The request was merged into the personal course step 1 branch after approval. The course step 2 branch is kept, and Source Control shows no changes.',
    },
    {
      id: 'comments-moved-to-file',
      text: 'What was agreed in the comments is moved into the file; Jira is linked to the change with a single link.',
    },
    {
      id: 'architect-condition',
      text: 'The architect involvement condition is checked; if the architect is involved, design.md and approval of the latest version sit alongside.',
    },
  ],
  next: '3',
  learning: [
    'Find errors and omissions in the draft.',
    'Fix the requirements while keeping the accepted scenarios.',
    'Get a human review of the current version.',
  ],
  application: `You can keep reviewing and agreeing on requirements this way without a model. Hand off the accepted version and any open questions to development. Next is step ${courseStepLabel('3')}, where you’ll learn how to link the documents of a single change.`,
};
