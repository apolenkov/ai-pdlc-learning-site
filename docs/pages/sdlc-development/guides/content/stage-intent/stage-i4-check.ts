import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'linter-structure',
    text: 'The linter has checked the structure: all sections, measurement fields, and change-N identifiers are in place.',
    answer: {
      expected:
        'The command <code>npm run intent:lint</code> in stage1 mode ends with a line that starts with <code>intent lint passed</code>',
      reason: 'The linter finds a missing section or field faster than a person.',
      otherwise:
        'Each line of the output names a section or a field: fix it and run the check again.',
      section: 'step-01',
    },
  },
  {
    id: 'meaning-checked',
    text: 'The meaning has been checked: the problem contains no solution, the boundaries and effect can be verified, and the effect has a number or a way to measure it.',
    answer: {
      expected:
        'A reviewer has read the document and found all three: a problem without a solution, boundaries that can be checked, a measurable effect.',
      reason: 'The linter passes a complete but weak document.',
      otherwise:
        'Send problems of meaning back to the product owner; the author fixes the structure.',
      section: 'step-02',
    },
  },
  {
    id: 'comments-resolved',
    text: "The tech lead's and the analyst's comments are resolved.",
    answer: {
      expected:
        'The request has no open threads: each comment of the tech lead and the analyst has a reply.',
      reason: 'An open thread means that the document may still change after approval.',
      otherwise:
        'Reply in the thread and close it. If the meaning changes, the product owner clarifies the text.',
      section: 'step-04',
    },
  },
  {
    id: 'single-approval',
    text: 'There is one approval, from the product owner.',
    answer: {
      expected:
        'One Approve of the product owner on the last commit, where the document already says “Status: accepted”.',
      reason: 'An approval covers only the revision it was given to.',
      otherwise:
        'A commit appeared after approval: repeat the checks and ask for approval of the new SHA.',
      section: 'step-04',
    },
  },
  {
    id: 'handoff-recorded',
    text: 'The handoff is recorded: who accepted it, where the decision is, and which revision the approval applies to.',
    answer: {
      expected:
        'A comment in the approved request names who accepted it, the link to the request, the full SHA, the path to intent.md and the selected change-N.',
      reason: 'Without the revision, analysis may take a later or unapproved text.',
      otherwise: 'Add the full SHA to the comment. Do not change intent.md.',
      section: 'step-05',
    },
  },
];
