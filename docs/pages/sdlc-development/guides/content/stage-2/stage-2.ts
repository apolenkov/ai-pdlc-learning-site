import type { LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { courseStepLabel } from '../references.ts';
import { check } from './stage-2-check.ts';
import { steps as draftSteps } from './stage-2-draft.ts';
import { steps as entrySteps } from './stage-2-entry.ts';
import { steps as reviewSteps } from './stage-2-review.ts';

export const stage: LearnerGuide = {
  corporate:
    'Work in the approved corporate Git system. On the main route, continue in the same working copy, which is already linked to your fork on the server. Do not change the shared main.',
  workaround:
    'Keep both personal branches and the Merge Request (MR) in one corporate fork. Create the Merge Request within the fork and send the link to the organizer. Do not force-push, and do not move materials to another service.',
  title: courseNames.guides['2'].title,
  rationale:
    '<p>Problem: approvals happened in emails and document comments, and later it was unclear which version had been reviewed. Goal: review in a merge request — the product owner approves, the analyst and tech lead comment on the latest version.</p><p>In GitLab, after an edit the previous approval does not cover the new version. Before merging, the tech lead verifies that the latest version is approved, and the product owner approves it again.</p>',
  summary: `Input: your branch from step ${courseStepLabel('1')}. You check the model’s draft with five questions and fix what you find. The product owner gives one approval — “this is what I asked for”. The analyst reviews meaning and completeness in comments, and the tech lead reviews feasibility. The architect comments when the criteria apply or when there is a dispute. More: <a href="#acceptance-rule">acceptance rule and merge request guide</a>.`,
  tools: ['Git', 'VS Code', 'Merge Request', 'Jira'],
  roles: [
    'The model prepares a draft; the analyst checks it against five questions and edits specification.md.',
    'The analyst and tech lead comment on the final version; the product owner gives one approval.',
    'The architect joins on triggers or a dispute; the decision is recorded in design.md.',
  ],
  steps: [...entrySteps, ...draftSteps, ...reviewSteps],
  output: `A cumulative specification.md with eight scenarios in the kept stage-2-reset branch. The request from the course step 2 branch into your course step 1 branch was merged after the latest version was approved. Source Control shows no changes. This accepted course step 2 result is the input to step ${courseStepLabel('3')}.`,
  check,
  learning: [
    'Find errors and omissions in the draft.',
    'Fix the requirements while keeping the accepted scenarios.',
    'Get a human review of the current version.',
  ],
  application: `You can keep reviewing and agreeing on requirements this way without a model. Hand off the accepted version and any open questions to development. Next is step ${courseStepLabel('3')}, where you’ll learn how to link the documents of a single change.`,
};
