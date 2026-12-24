import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'goal-and-analysis-place',
    text: 'Can you explain the goal of the changes and where analysis fits in the full cycle?',
    answer: {
      expected:
        'You name the loss and the goal: a decision got lost between chat, email and the document, so people and the model now read one accepted version. Analysis comes after “Intent and plan” and before “Architecture and design”.',
      reason: 'Without the goal, an Intent and a review look like extra paperwork.',
      otherwise:
        'Take one request of yours and show where its decision got lost. Then find “Requirements analysis” in the cycle diagram.',
      section: 'step-01',
    },
  },
  {
    id: 'sources-named',
    text: 'Can you say where the request, its meaning, the requirements and the status are stored?',
    answer: {
      expected:
        'In the training process the task holds the status and the discussion, the Intent holds what is needed and why, the Spec holds the behavior. Links connect them.',
      reason: 'When one decision lives in two places, nobody knows which one is current.',
      otherwise:
        'Name the source your own team uses. If two sources disagree, find the original request and the latest confirmed decision with its date.',
      section: 'step-03',
    },
  },
  {
    id: 'intent-matches-request',
    text: 'Does your Intent match the original request and the confirmed answers?',
    answer: {
      expected:
        'Every statement comes from the request or a confirmed answer, and the header names that source. What is not confirmed stays a question.',
      reason: 'A guess written as a fact gets built as if it had been asked for.',
      otherwise:
        'Move the guess to “Open Questions” and compare your document with the worked example.',
      section: 'step-04',
    },
  },
  {
    id: 'requirements-from-intent',
    text: 'Is it clear which requirements will come from the Intent and who approves them?',
    answer: {
      expected:
        'The requirements describe behavior that can be observed, for example: after an invalid term the old payment disappears. The analyst writes them, the tech lead comments, the product owner approves.',
      reason: 'Writing a requirement and approving it are decisions of different roles.',
      otherwise:
        'Open the roles list and name for your task who writes, who comments and who approves.',
      section: 'step-02',
    },
  },
];
