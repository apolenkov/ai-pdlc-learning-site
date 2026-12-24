import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'affected-people-parts',
    text: 'The affected people and parts of the product are named, including those whose work changes.',
    answer: {
      expected:
        'Website customers, support and the loan calculator screen. Support is there because its work changes too.',
      reason: 'A forgotten participant appears after release with a new request.',
      otherwise:
        'Go through the request and the answers: who sees the screen and who answers questions about it.',
      section: 'step-01',
    },
  },
  {
    id: 'explicit-non-goals',
    text: 'What we are explicitly not changing is recorded: systems, fees, the formula, and adjacent processes.',
    answer: {
      expected:
        '“Boundaries” says that the formula, the fees, other bank products and adjacent systems stay as they are.',
      reason: 'What is not named as excluded is easy to take as included.',
      otherwise:
        'Add the exclusion. If you are not sure, ask the product owner and record the question under “Open Questions”.',
      section: 'step-01',
    },
  },
  {
    id: 'constraints-named',
    text: 'Constraints are named: rules and limits we account for in advance.',
    answer: {
      expected:
        'For example: we calculate in the browser and send no data anywhere, with the source, the request and the answers.',
      reason: 'A constraint known in advance does not turn into rework later.',
      otherwise: 'Add where the constraint comes from. Without a source it is a question.',
      section: 'step-01',
    },
  },
  {
    id: 'open-question-addressee',
    text: 'Every open question has an addressee, a source, and a deadline; what is unknown stays a question.',
    answer: {
      expected:
        'Each line names who answers, where the question came from and by when, for example: support, the request, the end of the week.',
      reason: 'Nobody closes a question that has no addressee.',
      otherwise:
        'Add the missing part. With no answer yet, keep it a question and note what blocks it.',
      section: 'step-02',
    },
  },
  {
    id: 'structure-vs-meaning',
    text: 'The difference between the checks is clear: the structure check answers “all sections are present,” while a person checks the meaning.',
    answer: {
      expected:
        'The linter sees that the sections and fields are there. A person reads whether the problem has no solution and the boundaries can be checked.',
      reason: 'A complete but weak document passes the linter too.',
      otherwise:
        'Read your problem aloud: if it sounds like an order for a button, the structure check will not catch it.',
      section: 'step-03',
    },
  },
];
