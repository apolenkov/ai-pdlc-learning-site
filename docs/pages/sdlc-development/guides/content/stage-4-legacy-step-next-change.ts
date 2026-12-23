import { courseStepLabel } from './references.ts';
import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: `The next request is a new change, as in step ${courseStepLabel('5')}`,
    why: 'Once baseline is archived, the team will have a main specification. The next improvement is agreed as a separate change on top of this foundation, preserving the history of what changed and why.',
    actions: [
      'Together with the facilitator, confirm that archiving the baseline created <code>openspec/specs/payment-calculation/spec.md</code>, <code>openspec/specs/input-validation/spec.md</code> and <code>openspec/specs/calculator-screen/spec.md</code>.',
      'For the next request, such as Intent 2 on the amount limit from the bank\'s system, create a new change on top of the main spec, as on <a href="s4-product.html">step 5 “Product context”</a>. The main spec is never edited by hand.',
      'The organizer set up the metarepository for course step 5 differently: it has a single specification folder <code>openspec/specs/credit-calculator/</code>. The team chooses the split; that is fine.',
    ],
    links: [['Continue to step 5 “Product context”', 's4-product.html']],
    result:
      'You know how to move from the accepted current state to a new change: Intent → draft → independent review → human approval.',
    trouble:
      'If the baseline is not archived yet, wait for the handoff from the developer or organizer. Do not create the main spec by hand, and do not mix reconstructing the current state with a new enhancement.',
    advanced: null,
    nextUse: { href: 'a1-architecture.html', label: 'Architecture and design' },
  },
];
