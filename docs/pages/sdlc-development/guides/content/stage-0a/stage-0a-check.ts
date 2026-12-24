import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'preview-heading-sections',
    text: 'The intent.md preview shows the heading, sections, the list of boundaries and the task link.',
    answer: {
      expected:
        'A large heading, the sections “Problem”, “Boundaries” and “Task”, the boundaries as a bulleted list and the task number PILOT-001.',
      reason:
        'Colleagues read the preview, and a list that has merged into one line is easy to misread.',
      otherwise: 'Check for a space after # or - and a blank line between blocks.',
      section: 'step-01',
    },
  },
  {
    id: 'empty-result-disabled',
    text: 'After the computer steps, main says the export button is disabled when the result is empty.',
    answer: {
      expected:
        'On main, the “Boundaries” list in <code>intent.md</code> has the item “Empty result: the export button is disabled”.',
      reason: 'A branch only proposes a boundary. Merge puts it into main.',
      otherwise:
        'The old item is still there: switch to main and repeat the Merge. If Git refuses, keep your work and compare your steps with the lesson.',
      section: 'step-07',
    },
  },
  {
    id: 'history-four-commits',
    text: 'After steps 1–7, the history contains four Commit entries.',
    answer: {
      expected:
        'Right after step 7 the command <code>git log --oneline</code> prints four lines, one for each Commit of steps 1–7. After the GitLab part there are more lines, and the four Commits of steps 3–6 must be among them.',
      reason: 'Each Commit keeps one reason, so an earlier text can be found again.',
      otherwise:
        'Fewer lines: find the step whose Commit is missing. Edits without a Commit show up in <code>git status --short</code>',
      section: 'step-04',
    },
  },
  {
    id: 'draft-outside-git',
    text: 'draft.txt and .env stay on your computer and are not in Git.',
    answer: {
      expected:
        'The command <code>git ls-files</code> lists only <code>.gitignore</code> and <code>intent.md</code>, and both other files are still in the folder.',
      reason: 'A secret that got into the history stays there even after the file is deleted.',
      otherwise:
        'Check the names in .gitignore. The rule does not remove a file that Git already tracks: ask the organizer.',
      section: 'step-05',
    },
  },
  {
    id: 'shared-part-merged',
    text: 'After the shared part, the same MR is merged and main on your computer contains the 10,000-row limit item. If you skipped the GitLab part, check off only the result of the computer steps.',
    answer: {
      expected:
        'The request shows Merged, and after Pull <code>intent.md</code> on main says “If there are more than 10,000 rows, the system suggests narrowing the filter”.',
      reason: 'Merge changes main in GitLab only. Your computer gets the change with Pull.',
      otherwise:
        'The item is missing after Pull: check that the request is merged. If you work through a fork, keep origin as it is and get main from the target project with the command from step 14: <code>git pull --ff-only &quot;TARGET_PROJECT_URL&quot; main</code>',
      section: 'step-14',
    },
  },
];
