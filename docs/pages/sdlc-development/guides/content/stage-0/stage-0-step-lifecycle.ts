import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { figurePanes1To3 } from './stage-0-lifecycle-figure-panes-1-3.ts';
import { figurePanes4To5 } from './stage-0-lifecycle-figure-panes-4-5.ts';

export const steps: LearnerStep[] = [
  {
    title: 'The life of one change',
    why: 'One Intent can be refined through successive requirement changes. Course steps 1–2 store the Spec in Git; later, OpenSpec separates the proposal, behavior, technical design and future work. Code and release are the next stages.',
    figure: {
      html: figurePanes1To3 + figurePanes4To5,
    },
    actions: [
      'Follow one product through the course: a result error in step 1 → a reset in step 2 → a term in years in step 3.',
      'Separate requirements acceptance from code implementation and review.',
      'Explain why the bank limit in course step 5 is the next independent need.',
      'For each new document, state what it is for: the original Intent, the proposal, the behavior, or the technical design and plan.',
    ],
    result:
      'You can tell apart the Intent, the prepared requirements, the approved version and the implemented behavior.',
    trouble:
      'If you confuse the states of a change, separate the proposed behavior, the accepted requirements and the released result. Training planning ends before implementation; unfinished tasks are not marked as done.',
    advanced: null,
    links: [],
    nextUse: { href: '#step-06' },
  },
];
