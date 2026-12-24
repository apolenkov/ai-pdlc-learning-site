import type { LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { courseStepLabel } from '../references.ts';
import { steps as changeSteps } from './change/stage-3-change.ts';
import { steps as preparationSteps } from './preparation/stage-3-preparation.ts';
import { steps as reviewSteps } from './review/stage-3-review.ts';
import { check } from './stage-3-check.ts';

export const stage: LearnerGuide = {
  corporate:
    'Work in an approved corporate Git system. The OpenSpec command creates the document structure; the model instructions are already in the repository, and initialization does not invoke them.',
  workaround:
    'If Node.js or the OpenSpec CLI is unavailable, stop and request environment setup. Do not create the structure manually by guesswork, and do not move the materials to another service.',
  title: courseNames.guides['3'].title,
  rationale:
    '<p>Problem: changes to current requirements were edited directly in a Word document or on a Confluence page, and the change history was lost.</p><p>Goal: capture each change as a separate OpenSpec folder — why we are changing it, what changes, and what work and checks are needed. The accepted change is transferred to the main spec in Git, so you can see how the new version differs from the previous one. The model also gets a clear structure.</p>',
  summary: `Before this: preparation “SDD and OpenSpec” and step 2 “Review and agree on requirements.” Start with your accepted result from course step ${courseStepLabel('2')} and the same <a href="examples/credit-calculator-intents/intents/clear-calculation-result.html">intent</a> (<a href="examples/credit-calculator-intents/intents/clear-calculation-result.md" download>Download .md</a>). In one working folder, prepare an OpenSpec change: keep the eight scenarios from course step 2 and add the term in years. Code and task implementation belong to the development stage.`,
  tools: ['Git', 'Node.js 26 LTS', 'OpenSpec CLI', 'VS Code', 'Jira'],
  roles: [
    'The analyst reads the OpenSpec status/instructions and writes the requirements and plan manually.',
    "The product owner checks the requirements against the intent (“this is what I asked for”), the analyst checks meaning and completeness, the tech lead checks feasibility. The product owner's approval and the analyst's and tech lead's comments are required; the architect comments on triggers or a dispute and resolves the dispute. Details — <a href=\"s2-review.html#acceptance-rule\">acceptance rule and merge request guide</a>.",
    'The “With a model” block of step 5 “Product context” (<a href="#step-09">section “Record the handoff to step 5” on this page</a>) — an optional exercise after the manual work of step 3 has been accepted.',
  ],
  steps: [...preparationSteps, ...changeSteps, ...reviewSteps],
  output:
    "Accepted change add-reset-and-years-term and a personal merge request without code; approval of the latest version follows the acceptance rule. Main route: 7 requirements, 23 scenarios, 12 incomplete tasks, all 8 scenarios from course step 2 transferred. Entry from the training sample: the state of the starter repository's main spec (main) and the actual contents of the change are confirmed.",
  check,
  learning: [
    'Separate the purposes of the change files.',
    'Transfer the requirements without loss.',
    'Hand over the verified set with open implementation tasks.',
  ],
  application:
    'You can maintain OpenSpec sets on an ongoing basis without a model: the request, requirements and plan stay linked. Hand the reviewed set to a developer with the implementation tasks open. Step 5 “Product context” takes the whole set of changes from this step and works with the context of multiple product repositories.',
};
