import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'intent-from-source',
    text: 'A substantive Intent is drafted from the source.',
    answer: {
      expected:
        'Each expectation in <code>intents/clear-calculation-result.md</code> has a source line in the request or the answers: <code>request-and-answers.md</code>',
      reason:
        'A requirement without a source is your guess, and it gets built as if it had been asked for.',
      otherwise:
        'Ask the product owner. Save the confirmed answer in the Intent, or leave it there as an open question.',
      section: 'step-01',
    },
  },
  {
    id: 'personal-branch',
    text: 'The work is in your fork, in your personal branch for course step 1.',
    answer: {
      expected:
        'The VS Code status bar shows your branch, not main: <code>course/your_login/stage-1-error-result</code>',
      reason:
        'The shared main is the starting point for everyone, so your edits must not get into it.',
      otherwise:
        'Do not delete or reset anything. Before a commit, create your branch now: your edits move to it. After a commit in main, ask the organizer.',
      section: 'step-03',
    },
  },
  {
    id: 'sections-and-scenarios',
    text: 'Your specification matches the reference example.',
    answer: {
      expected:
        'Five sections, the error rule and five scenarios: the four original ones and one more. In it, 120,000 ₽ at 0% for 12 months gives 10,000 ₽, then a term of 1.5 months gives an error and “—”.',
      reason:
        'Step 2 starts from this file, so its comparison of versions shows only the new requirements.',
      otherwise:
        'Bring over the missing line from the reference example. If an original scenario has changed, restore it from the comparison in Source Control.',
      section: 'step-05',
    },
  },
  {
    id: 'resolved-question-removed',
    text: 'The resolved question is removed; the exercise has no open questions.',
    answer: {
      expected: '“Open questions” says only that there are no open questions in this exercise.',
      reason:
        'A question left next to its answer says that nothing is decided yet, and a developer may choose the other option.',
      otherwise:
        'Delete the old question and check that its answer is in the rules and in the fifth scenario.',
      section: 'step-04',
    },
  },
  {
    id: 'version-published',
    text: 'The saved version is published in your fork.',
    answer: {
      expected:
        'The command <code>git status --short --branch</code> prints one line: your branch, three dots and the same branch in your fork.',
      reason: 'Reviewers and step 2 see only what is in the fork, not what stays on your computer.',
      otherwise:
        'Lines with file names mean there is no commit yet. A line without three dots means the branch is not published. The word “ahead” means a commit is not pushed.',
      section: 'step-05',
    },
  },
  {
    id: 'task-links-branch',
    text: 'Your Jira task holds one link to your branch.',
    answer: {
      expected:
        'The link opens your step 1 branch in your fork. The requirements text is not copied into the task.',
      reason:
        'A copy in the task becomes a second version of the requirements and soon goes out of date.',
      otherwise: 'Replace the copy or the extra links with one link to the branch.',
      section: 'step-05',
    },
  },
];
