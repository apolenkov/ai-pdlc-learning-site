import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from './references.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Next — as in step 5 “Product context”',
    why: 'Once the first change is archived, a shared requirements baseline with history appears. Each subsequent request is captured as a new change on top of this baseline.',
    actions: [
      'Wait for the first change to be implemented, its code accepted, and the change archived in the development stage. The analyst checks <code>openspec/specs/credit-calculator/spec.md</code> with the accepted <code>add-monthly-payment</code>.',
      `Next intents: 1 — clearing the result on error, 2 — amount limit; these are new changes on top of the main spec. Open <a href="s4-product.html">step ${courseStepLabel('5')}</a> and continue according to its rules.`,
      'The only difference from course step 5 is the starting point: there, the organizer provided a baseline with history; here, you created it yourself.',
    ],
    links: [],
    result:
      'You move on to the regular cycle of course step 5: new intent, change, independent review, and human approval.',
    trouble:
      'If the first change has not been implemented or archived yet, do not create the main spec manually. Agree on the next action with the organizer and the developer; the new baseline must reflect an accepted and verified result.',
    advanced: null,
    nextUse: { href: 'a1-architecture.html', label: 'Architecture and design' },
  },
];
