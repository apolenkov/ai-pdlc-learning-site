import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as basicsSteps } from './stage-sdd-steps-basics.ts';
import { steps as standardSteps } from './stage-sdd-steps-standard.ts';
import { steps as maturityRouteSteps } from './stage-sdd-steps-maturity-route.ts';
import { steps as factorySteps } from './stage-sdd-steps-factory.ts';

export const stage: LearnerGuide = {
  corporate:
    "Work in approved corporate tools: documents are Markdown in Git rather than Confluence or Word, as covered in the prep “Why change the process”. Here you only read, so you don't need Git or the OpenSpec CLI.",
  workaround:
    "If a term or diagram is still unclear, write down your question and come back to it after step 1 “Requirements in Git”: practice will reinforce the concepts. Don't water a requirement down to a wish.",
  title: courseNames.guides['sdd'].title,
  summary: `Before this: the prep “Markdown, Git, GitLab”. Here you'll learn what SDD and OpenSpec are, where requirements and changes live, and what the analysis standard defines. Next: the prep “Metarepository”, then step 1 “Requirements in Git”.`,
  rationale:
    '<p>The problem: product wishes were passed around in chats and documents, with no way to check them. The goal of SDD is a testable Spec first, then code. There is an analysis standard, and the course teaches you to work by it.</p><p>OpenSpec does this step by step: <strong>proposal</strong> — why we change it, <strong>specs</strong> — what changes in behavior, <strong>tasks</strong> — a list of work items and checks, <strong>validate</strong> — a form check, <strong>archive</strong> — moving the accepted delta into the main spec.</p><p>The model prepares a draft and people check the meaning: review follows the <a href="index.html#acceptance-rule">acceptance rule</a>.</p>',
  tools: [],
  roles: [
    'The analyst reads: the goal of this block is to understand the approach and the route; there is no practice here.',
    'Review follows the <a href="index.html#acceptance-rule">acceptance rule</a>; acceptance goes through a Merge Request (MR) in course steps 2 and 3.',
  ],
  steps: [...basicsSteps, ...standardSteps, ...maturityRouteSteps, ...factorySteps],
  output: `An understanding of the SDD approach, the OpenSpec file map, the analysis standard rules and the course route; you do not need Git or the OpenSpec CLI for this. You practise writing up a change in step ${courseStepLabel('3')}.`,
  check: [
    {
      id: 'requirement-implementation-verification',
      text: 'I can tell a requirement, implementation and verification apart.',
    },
    {
      id: 'proposal-and-delta-purpose',
      text: 'I can name the purpose of proposal.md, the requirements delta, design.md and tasks.md, and tell current requirements from a proposed change.',
    },
    {
      id: 'validate-form-review-meaning',
      text: 'I know the limits <code>openspec validate</code>: it checks the form; review checks meaning and completeness against the <a href="index.html#acceptance-rule">acceptance rule</a>.',
    },
    {
      id: 'standard-rules-steps',
      text: 'I can name what the analysis standard defines and the course step for each rule.',
    },
    {
      id: 'next-metarepository',
      text: `Next: the “Metarepository” preparation, then step ${courseStepLabel('1')}.`,
    },
  ],
  next: 'metarepo',
  learning: [
    'Tell a wish, a requirement and an implementation apart.',
    'Name what the analysis standard defines.',
    'Name what validate checks (the form), who reviews (product owner, analyst, tech lead) and who accepts the change (the decision owner; in the example, the product owner).',
  ],
  application:
    'Use testable behavior and the standard to discuss a small enhancement before any code is written. In course step 3, your result from course step 2 is moved into an OpenSpec set; in course step 5, the accepted set is used in the product context.',
};
