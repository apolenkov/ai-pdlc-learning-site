import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'draft-five-questions',
    text: 'The errors found by the five questions are fixed.',
    answer: {
      expected:
        'After you fix the practice draft: no confirmation before reset, a scenario for reset after an error. Also a rate of 16%, a reset without calculation, and the 1.5 months error at the term field.',
      reason:
        'A model draft reads smoothly and can still add, lose or change things. Each question catches one kind of error.',
      otherwise:
        'Compare with the table of five errors in “If it didn’t work”. A draft from your own model may have other errors.',
      section: 'step-04',
    },
  },
  {
    id: 'scenarios-preserved',
    text: 'The five course step 1 scenarios are kept; the reset added three scenarios without recalculation.',
    answer: {
      expected:
        'Eight scenarios. The new ones: reset after a calculation, after an error and repeated. Each ends with 3,000,000 ₽, 16%, 240 months, no errors and “—”.',
      reason: 'The file is cumulative: a lost scenario silently cancels an accepted requirement.',
      otherwise:
        'Compare the file with your step 1 branch and restore every scenario of step 1 that was changed or removed.',
      section: 'step-04',
    },
  },
  {
    id: 'comments-moved-to-file',
    text: 'What was agreed in the comments is moved into the file.',
    answer: {
      expected:
        'Every accepted comment is visible in the file, and the request shows the commit with this edit.',
      reason: 'Step 3 and the developer read the file, not the discussion.',
      otherwise:
        'Write the decision into the file, commit and push to the same branch. Then the latest version needs approval again.',
      section: 'step-06',
    },
  },
  {
    id: 'architect-condition',
    text: 'The architect involvement condition is checked.',
    answer: {
      expected:
        'The file header says “Architectural review: not required”: the calculation is local, values are not stored or sent, and there is no dispute.',
      reason: 'The line shows that the check was made, not forgotten.',
      otherwise:
        'With a trigger (data, integrations, security, performance) or a dispute, write “requested”, call the architect in the request and record the decision in <code>design.md</code>.',
      section: 'step-07',
    },
  },
  {
    id: 'approval-renewed',
    text: 'After the edits, the product owner renewed the approval.',
    answer: {
      expected:
        'The approval is newer than the last commit, and the comment threads of the analyst and the tech lead are resolved.',
      reason: 'An approval covers only the text the person has read.',
      otherwise:
        'Click Re-request review and ask the product owner to approve again. Without a reviewer, leave the request open: acceptance is pending.',
      section: 'step-07',
    },
  },
  {
    id: 'merged-after-approval',
    text: 'The request was merged into the personal course step 1 branch after approval.',
    answer: {
      expected:
        'The request is marked Merged, your Jira task holds one link to it, the step 2 branch is still on the server. The target is your step 1 branch: <code>course/your_login/stage-1-error-result</code>',
      reason: 'The shared main stays untouched, and step 3 starts from the step 2 branch.',
      otherwise:
        'With a wrong target, stop and ask the organizer; do not force-push. A deleted branch comes back with this command: <code>git push origin course/your_login/stage-2-reset</code>',
      section: 'step-08',
    },
  },
];
