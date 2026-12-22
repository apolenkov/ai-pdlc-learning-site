import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as entrySteps } from './stage-4-new-step-entry.ts';
import { steps as repositorySteps } from './stage-4-new-step-repository.ts';
import { steps as environmentSteps } from './stage-4-new-step-environment.ts';
import { steps as intentSteps } from './stage-4-new-step-intent.ts';
import { steps as reviewSteps } from './stage-4-new-step-review.ts';
import { steps as nextSteps } from './stage-4-new-step-next.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['4-new'].title,
  rationale:
    '<p>Problem: a new product started with a Word document or Confluence page, and its requirements were connected to future code only later. Goal: create the metarepository and record the first change in Markdown and OpenSpec from the start. Git keeps every version, so the product history is available to people and the model from day one.</p>',
  summary:
    'Step 6 has two paths: a new product and an existing product. Start with an empty repository supplied by the organizer and the product owner’s request. The outcome is a metarepository environment and an accepted add-monthly-payment change with ADDED requirements. The model drafts the materials, an independent model checks the sources, and people approve the result. The main specification is created after implementation and archiving during the development stage; after that, continue as in step 5 “Product context.”',
  tools: ['VS Code', 'Kilo Code', 'corporate model', 'Git', 'OpenSpec'],
  roles: [
    "The analyst leads the preparation and checks the requirements against the intent and the product owner's answers.",
    'The product owner writes the intent, answers questions, and approves README.md.',
    "The tech lead approves AGENTS.md — the model's working rules — and checks that the requirements are feasible.",
    'The product owner gives approval; the analyst and tech lead leave mandatory comments. The architect joins on triggers or a dispute.',
    'The model prepares drafts and independently checks sources; it does not provide human approval.',
    'The developer implements the accepted change and archives it after code acceptance in the development stage.',
  ],
  output:
    'The meta-repository environment and the accepted add-monthly-payment: credit-calculator ADDED requirements, answers and open questions in proposal.md, open implementation tasks in tasks.md. Code and the main spec belong to the development stage.',
  check: [
    {
      id: 'repository-files-present',
      text: 'Are openspec/config.yaml, README.md, CONTEXT.md, an approved AGENTS.md, and the template in intents/ present?',
    },
    {
      id: 'requirements-backed',
      text: "Is every ADDED requirement and scenario backed by the intent or a product owner's answer? Do ambiguities remain as open questions in proposal.md?",
    },
    {
      id: 'tasks-open-no-code',
      text: 'Are the implementation tasks in tasks.md open, with no code and no manually created main spec?',
    },
    {
      id: 'independent-review',
      text: 'Was the independent review done in a new Kilo task with no history? Were the comments fixed in the original task?',
    },
    {
      id: 'approval-current-version',
      text: "Are the product owner's approval and the analyst's and tech lead's comments on the current version? If triggers apply or there is a dispute, is the architect involved?",
    },
    {
      id: 'main-spec-after-archive',
      text: `Why will the main spec appear after implementation and archiving, and how does the next request continue step ${courseStepLabel('5')}?`,
    },
  ],
  next: 'architecture',
  steps: [
    ...entrySteps,
    ...repositorySteps,
    ...environmentSteps,
    ...intentSteps,
    ...reviewSteps,
    ...nextSteps,
  ],
  corporate:
    'The organizer provides an empty repository and fork access; the tools and model are set up according to the corporate guide.',
  workaround:
    'If access is not ready, study the steps and the reference answers on the page. Get the address from the organizer before the practice session.',
  learning: [
    'Prepare the context for a new product.',
    'Write the first intent and requirements.',
    'Check the sources and agree on the first version.',
  ],
  application:
    'For a new product, first agree on the problem, scope, and first requirements. Then use this initial context for the next request in course step 5; the model must not invent missing business answers.',
};
