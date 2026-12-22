import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as preparationSteps } from './stage-3-star-preparation.ts';
import { steps as planningSteps } from './stage-3-star-planning.ts';
import { steps as reviewSteps } from './stage-3-star-review.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['3-star'].title,
  rationale: `<p>Problem: product context was assembled by hand from old Word documents, Confluence pages, task attachments, and other people’s repositories. Goal: collect requirements, domain language, and exact service links in one product metarepository using Markdown, Git, and OpenSpec. The analyst and model work from the same sources instead of finding them again for every change.</p>`,
  summary:
    'Start with the Jira request, intent 2 “amount limit from the bank system,” and a baseline: either the verified training kit provided by the organizer or your accepted result from step 3 “Change with OpenSpec” (in that case, set the issued baseline fields to your own baseline). The architect is involved because the change connects to the bank system. A skill (a ready-made instruction for the model) prepares the working copy of the code and the requirements store. Implementation, archiving, and updating the main specification belong to the development stage.',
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
    'A Kilo task drafts the change; a fresh Kilo task without draft history (or another approved model) independently checks the files before people. Acceptance requires the product owner\'s approval and comments from the analyst and tech lead; the architect is mandatory (the bank-system integration is a trigger). Details — <a href="index.html#acceptance-rule">acceptance rule and merge request guide</a>.',
    'The developer receives an already prepared separate copy of the service and uses it only in the later implementation workshop.',
  ],
  steps: [...preparationSteps, ...planningSteps, ...reviewSteps],
  corporate:
    'The organizer publishes the reviewed requirements base and provides the six handout fields; the learner forks the metarepository and works in a single working copy of the requirements folder through VS Code + Kilo with the approved model. The planning source, the service snapshot, and secrets are kept separate.',
  workaround:
    'If the access, the store path or the snapshot does not match, stop and report the exact action to the organizer. Do not move data to an unapproved model, do not reassign the store without confirming the exact paths, and do not bypass branch protection.',
  output:
    'The accepted limit-credit-amount change with design.md inside your fork after an independent model review and human approval under the acceptance rule, a merge request to the assigned base, and a file-verified list of changes, final scenarios and unfinished tasks. The developer has received one message with five fields.',
  check: [
    {
      id: 'base-published-fork',
      text: 'The organizer separately published the requirements base; the learner cloned their fork through VS Code, and the preparation report confirmed that the issued branch and the exact version matched before any changes.',
    },
    {
      id: 'skill-prepared-pair',
      text: 'A single preparation skill run from the project folder prepared a clean “requirements and code” pair at exact versions; the storage path, its check, the two preparations, and the final path were verified against the live report, not against templates.',
    },
    {
      id: 'versions-verified',
      text: 'The planning version and the service version were verified independently and not derived from each other; they may match or differ; all actual active changes and the allowed empty set of main specs have been carried over.',
    },
    {
      id: 'discussion-confirmed-fields',
      text: "The discussion confirmed the exercise conditions, the actual fields, and the expectations to be replaced; the full example has two of them, and the short route does not invent a second one. The architect writes design.md; the model prepared the draft at the analyst's command; the architect reviewed the text and left a comment on the acceptance rule. You confirmed either the choice or skipping the decision-point analysis.",
    },
    {
      id: 'scenarios-recounted',
      text: 'The final scenarios are recounted from the files as unchanged + replaced + new, with no double counting; unfinished tasks are counted separately. Neither scenarios nor tasks were added to match the number in the example.',
    },
    {
      id: 'independent-review',
      text: 'Before human review, the files were independently checked by a new Kilo task without the draft history (or by another approved model); you accepted and fixed the comments or rejected them with a reason. The merge request uses the issued IMPORT_BASE_BRANCH within your fork. Approval for the current version has been collected per the acceptance rule; a model review does not replace human approval. After the merge request is accepted, the output of the analysis is the accepted change.',
    },
    {
      id: 'handoff-without-transfer',
      text: 'Transfer, archiving, sync, and code changes were not performed; the developer received the storage and an already prepared separate copy of the code at the service version; .workspace remains read-only.',
    },
  ],
  base: '3',
  next: 'architecture',
  learning: [
    'Find and link the product sources.',
    'Clarify the requirements with the model and check the answers.',
    'Prepare and agree on the package for development.',
  ],
  application:
    'Use the linked documentation, code and product rules to review a new request with the model. Hand the accepted requirements and technical decisions over to the developers; applying the code and archiving are the next stage.',
};
