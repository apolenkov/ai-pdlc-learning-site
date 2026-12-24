import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'requirement-implementation-verification',
    text: 'I can tell a requirement, implementation and verification apart.',
    answer: {
      expected:
        'On the calculator: the requirement is that 120,000 ₽ at 0% for 12 months gives 10,000 ₽. The implementation is the code that counts it. The verification is entering these values and comparing the result.',
      reason: 'A requirement retold from the code cannot show that the code is wrong.',
      otherwise:
        'Find the input data, the action and the expected result. If the result cannot be observed, it is not yet a requirement.',
      section: 'step-01',
    },
  },
  {
    id: 'proposal-and-delta-purpose',
    text: 'I can name the purpose of proposal.md, the requirements delta, design.md and tasks.md.',
    answer: {
      expected:
        'proposal.md says why we change it, the delta says what changes in behavior, design.md says how it is built, tasks.md lists the work and the checks.',
      reason:
        'Each file has its own reader, so a reviewer of behavior does not have to read the plan of work.',
      otherwise:
        'Open the file map and the table “Who writes and who reviews”. design.md appears only when data, integrations, security or performance call for it, or in a dispute.',
      section: 'step-02',
    },
  },
  {
    id: 'current-and-proposed',
    text: 'I can tell current requirements from a proposed change.',
    answer: {
      expected:
        'Current requirements are in <code>openspec/specs/</code>, a proposed change is in <code>openspec/changes/</code>, and accepted changes are kept in the archive.',
      reason: 'Whoever builds from a proposal builds what has not been accepted yet.',
      otherwise:
        'Follow the arrows of the file map: the delta reaches the main spec only when the accepted change is archived.',
      section: 'step-02',
    },
  },
  {
    id: 'validate-form-review-meaning',
    text: 'I know the limits <code>openspec validate</code>: it checks the form; review checks meaning and completeness against the <a href="s2-review.html#acceptance-rule">acceptance rule</a>.',
    answer: {
      expected:
        'A change can pass the command and still miss a scenario or say the wrong number. Only people find that.',
      reason: 'The command reads the form of the documents, not the intent behind them.',
      otherwise:
        'Open the lifecycle description in step 2 and name who checks the form and who checks the meaning.',
      section: 'step-02',
    },
  },
  {
    id: 'standard-rules-steps',
    text: 'I can name what the analysis standard defines and the course step for each rule.',
    answer: {
      expected:
        'Where knowledge is stored, who reviews it and how the process grows. For example, comments and one approval come in course step 2, a change in OpenSpec in course step 3.',
      reason: 'Knowing the step, you return to a rule when you need it.',
      otherwise:
        'Find the rule in the table “What the standard defines and where it appears in the course”, column “Where in the course”.',
      section: 'step-03',
    },
  },
];
