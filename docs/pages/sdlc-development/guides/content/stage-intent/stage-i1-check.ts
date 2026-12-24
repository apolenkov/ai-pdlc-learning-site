import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'problem-user-words',
    text: "The problem is written in the user's words and contains no ready-made solution.",
    answer: {
      expected:
        'For the calculator: “I clicked ‘Calculate,’ but the old figure is still there”. It shows who runs into it and what gets in the way, with no button or other solution.',
      reason:
        'A ready-made solution in the problem makes the choice before the need is understood.',
      otherwise: 'Take “add a button” out of the problem and ask what gets in the way without it.',
      section: 'step-03',
    },
  },
  {
    id: 'outcome-describes-change',
    text: 'The outcome describes what a person will be able to do after the change.',
    answer: {
      expected:
        'The customer can see that no calculation was performed, understand which field to correct and restore the form.',
      reason:
        'An ability of a person can be checked after release; a new button only shows that it exists.',
      otherwise: 'Rewrite “we add …” as “the customer can …”.',
      section: 'step-03',
    },
  },
  {
    id: 'impact-number',
    text: 'The impact is stated as a number: metric, “before” value, target, check date, measurement method, responsible person.',
    answer: {
      expected:
        'Support requests caused by an old payment: 42 a week before, a target of 25 by March. Also named: a check date of 2027-03-31, the support request log and the product owner. The numbers and the date are fictional training values.',
      reason: 'Without a number and a date nobody can say whether the change helped.',
      otherwise: 'Add the missing field. Mark a number invented for practice as a training value.',
      section: 'step-03',
    },
  },
  {
    id: 'measurement-method-deadline',
    text: 'No unknown number is made up; instead, the measurement method, the responsible person, and the deadline are recorded.',
    answer: {
      expected:
        'Where a value is unknown, the field says “not determined” with the reason, and it is clear how to measure it, who does it and by when.',
      reason: 'An invented number looks like a fact and leads the decision.',
      otherwise:
        'Remove the guess and write how you will get the number. A critical gap blocks approval.',
      section: 'step-03',
    },
  },
  {
    id: 'writer-and-approver',
    text: 'It is clear who writes and who approves: the product owner writes, and the analyst helps with questions.',
    answer: {
      expected:
        'The product owner writes and approves intent.md; the analyst helps with questions, boundaries and verifiability.',
      reason: 'The owner knows the effect and the boundaries and answers for the meaning.',
      otherwise: 'If someone else changed the meaning, send the edit back to the product owner.',
      section: 'step-02',
    },
  },
];
