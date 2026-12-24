import type { LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { steps as planningSteps } from './planning/stage-3-star-planning.ts';
import { steps as preparationSteps } from './preparation/stage-3-star-preparation.ts';
import { steps as reviewSteps } from './review/stage-3-star-review.ts';
import { check } from './stage-3-star-check.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['3-star'].title,
  rationale: `<p>Problem: product context was assembled by hand from old Word documents, Confluence pages, task attachments, and other people’s repositories. Goal: collect requirements, domain language, and exact service links in one product metarepository using Markdown, Git, and OpenSpec. The analyst and model work from the same sources instead of finding them again for every change.</p>`,
  summary:
    'What you need:</p><ul class="hero-summary"><li>the Jira request;</li><li>intent 2 “amount limit from the bank system”;</li><li>a baseline: the verified training kit provided by the organizer, or your accepted result from step 3 “Change with OpenSpec”.</li></ul><p class="hero-summary">With your own result, put your baseline into the issued baseline fields. The architect takes part because the change connects to the bank system. A skill (a ready-made instruction for the model) prepares the working copy of the code and the requirements store. Code, archiving and the main specification update come later, at the development stage.',
  tools: [
    'VS Code',
    'Kilo Code',
    'corporate model',
    'Git',
    'Node.js 26 LTS',
    'npm',
    'OpenSpec · Store',
    'Jira',
  ],
  roles: [
    'The organizer separately prepares and publishes the reviewed requirements base with all actual changes and the verified planning and service version IDs, then provides the six handout fields (metarepository URL, base branch, base version, planning version, service version, review link); the organizer does not use your local folder.',
    "The analyst clones a personal fork of the requirements repository, selects the issued branch, runs a single skill that sets up the code copy and the store, answers the model's questions, and makes the decisions.",
    'A Kilo task drafts the change; a fresh Kilo task without draft history (or another approved model) independently checks the files before people. Acceptance requires the product owner\'s approval and comments from the analyst and tech lead; the architect is mandatory (the bank-system integration is a trigger). Details — <a href="s2-review.html#acceptance-rule">acceptance rule and merge request guide</a>.',
    'The developer receives an already prepared separate copy of the service and uses it only in the later implementation workshop.',
  ],
  steps: [...preparationSteps, ...planningSteps, ...reviewSteps],
  corporate:
    'The organizer publishes the reviewed requirements base and provides the six handout fields; the learner forks the metarepository and works in a single working copy of the requirements folder through VS Code + Kilo with the approved model. The planning source, the service snapshot, and secrets are kept separate.',
  workaround:
    'If the access, the store path or the snapshot does not match, stop and report the exact action to the organizer. Do not move data to an unapproved model, do not reassign the store without confirming the exact paths, and do not bypass branch protection.',
  output:
    'The accepted limit-credit-amount change with design.md is inside your fork after an independent model review and human approval under the acceptance rule. There is also a merge request to the assigned base and a file-verified list of changes, final scenarios and unfinished tasks. The developer has received one message with five fields.',
  check,
  base: '3',
  learning: [
    'Find and link the product sources.',
    'Clarify the requirements with the model and check the answers.',
    'Prepare and agree on the package for development.',
  ],
  application:
    'Use the linked documentation, code and product rules to review a new request with the model. Hand the accepted requirements and technical decisions over to the developers; applying the code and archiving are the next stage.',
};
