import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'code-merged-sha',
    text: 'Code and tests are merged into your personal stage-4-code-base branch in the code fork.',
    answer: {
      expected:
        'On the updated code base branch, both lines must match the latest SHA of that branch in GitLab: <code>git rev-parse HEAD refs/remotes/fork/course/&lt;LOGIN&gt;/stage-4-code-base</code>',
      reason: 'A commit that stays only on your disk is lost together with the folder.',
      otherwise:
        'If the lines differ, check the push and the merge request. If the branches have diverged, stop and do not reset.',
      section: 'step-06',
    },
  },
  {
    id: 'scenarios-linked-checks',
    text: 'Every final scenario has a real check.',
    answer: {
      expected:
        'Each scenario has a test or a browser check that the developer and the analyst confirm. The range 10,000–100,000,000 ₽ is accepted at both ends; 9,999 and 100,000,001 ₽ give an error and “—”.',
      reason:
        'The number of tests is not the number of scenarios, and green tests alone do not prove acceptance.',
      otherwise:
        'Leave the task open, write down the reason and return it to the implementation task. The merge waits for a person to confirm.',
      section: 'step-05',
    },
  },
  {
    id: 'tasks-confirmed-merged',
    text: 'The confirmed task statuses are in main of your requirements fork.',
    answer: {
      expected:
        'In tasks.md on that branch only the checked tasks are ticked, and local and remote main point to the same commit.',
      reason: 'A tick tells the next person that the requirement works.',
      otherwise:
        'Clear the ticks that have no evidence, push the accepted requirements branch and merge its request into main of your fork.',
      section: 'step-06',
    },
  },
  {
    id: 'archive-updated',
    text: 'The implemented changes are in the archive.',
    answer: {
      expected:
        'In main of your requirements fork each of them sits in a dated folder of the archive and is gone from the active changes. The last one is the limit: <code>openspec/changes/archive/&lt;date&gt;-limit-credit-amount/</code>',
      reason:
        'Archiving moves the accepted difference into the main specification and keeps the history.',
      otherwise:
        'Stop at the first error and read the output. Check the order of dependencies, do not skip the specification update and do not move folders by hand.',
      section: 'step-07',
    },
  },
  {
    id: 'main-spec-matches',
    text: 'The main specification matches the accepted change.',
    answer: {
      expected:
        'The amount range and its error scenarios from the accepted change are in the file: <code>openspec/specs/credit-calculator/spec.md</code>',
      reason: 'The next change is written on top of this file, so a lost scenario stays lost.',
      otherwise:
        'Do not merge the archive request and do not edit the specification by hand. The developer reads the archive output and the analyst checks the result again.',
      section: 'step-07',
    },
  },
  {
    id: 'upstream-and-pin-unchanged',
    text: 'The shared main and the pinned service version are unchanged.',
    answer: {
      expected:
        'Both requests went to the target branches in your forks. The code fork kept main unchanged and services.lock.yaml still names the starting commit.',
      reason:
        'The shared main and the pinned version are the starting point for everyone; updating the pin is a separate organizer action.',
      otherwise:
        'Do not rewrite the shared history. Tell the organizer what was changed and where, and take the edit of the pin out of your request.',
      section: 'step-07',
    },
  },
];
