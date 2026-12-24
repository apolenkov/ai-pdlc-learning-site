import type { LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { courseStepLabel } from '../references.ts';
import { check } from './stage-4-legacy-check.ts';
import { steps as componentsSteps } from './stage-4-legacy-step-components.ts';
import { steps as currentStateSteps } from './stage-4-legacy-step-current-state.ts';
import { steps as discrepancySteps } from './stage-4-legacy-step-discrepancies.ts';
import { steps as draftSteps } from './stage-4-legacy-step-draft.ts';
import { steps as nextChangeSteps } from './stage-4-legacy-step-next-change.ts';
import { steps as reviewSteps } from './stage-4-legacy-step-review.ts';
import { steps as sourceCopySteps } from './stage-4-legacy-step-source-copy.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['4-legacy'].title,
  rationale:
    '<p>Problem: requirements for the working product were scattered across a 2021 Word specification, a Confluence page, and task attachments. Goal: describe current behavior by component in Markdown and OpenSpec, then compare it with observations. Git keeps the versions, so you can see what has been described, confirmed, and what still differs.</p>',
  summary:
    'Step 6 has two paths: a new product and an existing product. Start with a working product whose requirements are not in a repository: the 2021 specification in Word, a Confluence page, and the analyst’s observations. The outcome is an accepted baseline-current-state change with requirements marked ADDED (recorded for the first time) for each component.</p><p class="hero-summary">The model drafts the change, you resolve discrepancies, and an independent model review comes before human approval. After archiving during the development stage, this change becomes the main specification.',
  tools: ['VS Code', 'Kilo Code', 'approved company model', 'Git', 'OpenSpec', 'Word'],
  roles: [
    'The analyst leads the analysis, checks scenarios against observations, and records decisions in the change.',
    'The product owner answers open questions and confirms: “this is what I asked for.”',
    'The model prepares drafts and independently checks the sources; it does not give approval on behalf of people.',
    'The product owner approves; the analyst and tech lead leave mandatory comments; the architect comments on triggers or a dispute and resolves the dispute.',
    'The developer or organizer archives the accepted baseline-current-state change at the development stage; this is not a course step.',
  ],
  output:
    'Accepted change baseline-current-state: ADDED requirements for three components, analyzed discrepancies and confirmed scenarios. The main specification will appear after archiving at the development stage.',
  check,
  steps: [
    ...currentStateSteps,
    ...sourceCopySteps,
    ...componentsSteps,
    ...draftSteps,
    ...discrepancySteps,
    ...reviewSteps,
    ...nextChangeSteps,
  ],
  learning: [
    'Compare the documents with the observed behavior.',
    'Resolve the discrepancies between sources.',
    'Agree on the description of the current state.',
  ],
  application: `Before improving an existing product, compare the documents with its observed behavior. Give the team an agreed description and the remaining discrepancies; in step ${courseStepLabel('5')}, you can use it to prepare a specific change.`,
};
