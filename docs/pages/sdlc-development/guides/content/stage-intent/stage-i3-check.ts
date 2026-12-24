import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'standalone-changes',
    text: 'Each line of the plan is a standalone change with an outcome, a role, a dependency and a done criterion.',
    answer: {
      expected:
        'In the calculator plan these are change-1 — input error; change-2 — form reset; and change-3 — term in years. Each says what a person gets, who does it, what it depends on and when it is done.',
      reason: 'A standalone change can go to analysis and be accepted on its own.',
      otherwise:
        'A line that cannot be accepted alone is merged or split. A line such as “write the code” is a task, not a product change.',
      section: 'step-02',
    },
  },
  {
    id: 'no-calendar-promises',
    text: 'The plan has no calendar commitments.',
    answer: {
      expected: 'No dates or deadlines: only the changes and, where needed, their order.',
      reason: 'A date in the plan reads as a promise that nobody has estimated.',
      otherwise:
        'Remove the date from the line and pass the deadline question to the product owner.',
      section: 'step-01',
    },
  },
  {
    id: 'change-identifiers',
    text: 'Each plan line has its own identifier: change-1, change-2 and so on.',
    answer: {
      expected: 'The calculator plan has change-1, change-2 and change-3, with no repeats.',
      reason: 'Requirements analysis refers to a plan item by this identifier.',
      otherwise: 'Give each line its own identifier. The linter reports a repeated one.',
      section: 'step-04',
    },
  },
  {
    id: 'meaningful-dependencies',
    text: "Only dependencies that follow from the meaning are named. Where there is no link, the order is marked as the owner's decision.",
    answer: {
      expected:
        'In the training example no change depends on another; the order after change-1 is written as the product owner’s decision.',
      reason: 'A false dependency holds back work that could go in parallel.',
      otherwise:
        'Put a dash instead of the dependency and state that the order is the owner’s decision.',
      section: 'step-02',
    },
  },
  {
    id: 'risk-response-plan',
    text: 'Each risk has a plan for what to do if it occurs.',
    answer: {
      expected:
        'For example: customers do not understand the message, so the text is clarified with support. Every risk has such a line.',
      reason: 'A risk without a fallback only says that you are worried.',
      otherwise: 'Add who does what, or send the question back to the product owner.',
      section: 'step-03',
    },
  },
  {
    id: 'plan-roles',
    text: 'The product owner writes, the analyst helps, and the tech lead comments on whether the plan can be built.',
    answer: {
      expected:
        'The author and the helper are named, and the tech lead is a reviewer. The single approval of the product owner comes in course step 4.',
      reason: 'The tech lead finds what cannot be built before analysis starts.',
      otherwise: 'Add the tech lead to the reviewers of the request in course step 4.',
      section: 'step-01',
    },
  },
];
