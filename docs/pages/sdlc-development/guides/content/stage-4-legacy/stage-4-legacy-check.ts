import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'main-spec-not-edited',
    text: 'I can explain why even the first main specification is not written by hand.',
    answer: {
      expected:
        'Archiving the accepted baseline-current-state at the development stage creates a specification for each component: payment-calculation, input-validation and calculator-screen.',
      reason:
        'The change keeps the sources and the review; a file written by hand would skip both. The next request is a new change on top of the result.',
      otherwise:
        'If openspec/specs/ already has files in your branch, take them out of the request and keep the requirements in the change folder.',
      section: 'step-03',
    },
  },
  {
    id: 'discrepancies-resolved',
    text: 'Each of the six discrepancies has a decision or an open question.',
    answer: {
      expected:
        'Term: whole months from 1, no upper limit. Initial values: 3,000,000 ₽, 16%, 240 months. Error: the old result stays. Amount: unlimited. Internet Explorer: not supported, to be confirmed. Purpose: an open question.',
      reason:
        'Observed behaviour comes first, then the latest dated decision; a comment is not a decision.',
      otherwise:
        'Compare with the worked example of the resolution and record in proposal.md the source of each decision.',
      section: 'step-05',
    },
  },
  {
    id: 'stale-defect-in-current-state',
    text: 'The known stale-result defect is described as the product works now.',
    answer: {
      expected:
        'After a payment of 10,000 ₽, a term of 1.5 months brings the message “Check the entered values”, and 10,000 ₽ stays on the screen. Clearing the result is a separate change.',
      reason: 'The current state must not present the wished behaviour as the real one.',
      otherwise:
        'If the model wrote that the result is cleared, return it to the observations and move the fix to a later change.',
      section: 'step-05',
    },
  },
  {
    id: 'scenarios-checked',
    text: 'Every ticked task in tasks.md is a scenario you have really checked.',
    answer: {
      expected:
        'Each tick stands for a comparison of one scenario with observed-2026.md and the listed sources. A scenario you have not compared stays open.',
      reason:
        'These tasks are checks, not implementation: a tick without a check turns a draft into a false fact.',
      otherwise:
        'Clear the tick, run the check on the training calculator or in the sources, and record any difference.',
      section: 'step-05',
    },
  },
  {
    id: 'review-roles',
    text: 'I can say who approves the change and who only comments.',
    answer: {
      expected:
        'The product owner approves. The analyst and the tech lead leave mandatory comments, the architect joins on triggers or a dispute, and the model gives neither.',
      reason: 'Only people confirm that this is how the product works and that nothing is lost.',
      otherwise:
        'Open the acceptance rule. If one person is both the author and the product owner, ask the organizer to separate the roles.',
      section: 'step-06',
    },
  },
];
