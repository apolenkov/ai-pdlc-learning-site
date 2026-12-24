import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Another model reviews the code',
    why: 'The independent review is separated from the implementation history. Findings with files and lines help the developer check that the whole contract is covered.',
    actions: [
      'Developer — open a new Kilo task without the implementation history. If the organizer named a different approved model, select it. Grant read-only access to the requirements and the code, and send the block below.',
      'Developer — work through the findings; make fixes in the original implementation task. Then rerun the checks for the affected scenarios.',
      "Analyst — check comments about what the scenarios mean against the accepted change. A model review does not replace the developer's review or the analyst's confirmation.",
    ],
    result:
      'There are independent findings with file and line; fixes are verified, and open questions are listed explicitly.',
    trouble:
      'If the new task refers to the implementation history or changes files, the developer stops it and repeats the review in a new read-only task.',
    links: [],
    advanced: null,
    example: {
      label: 'New Kilo task · independent code review',
      i18nPre: 'prompt',
      content:
        'Review the code read-only, without implementation history. Read AGENTS.md in both folders, the accepted PLANNING_SHA, and the final code SHA.\nCompare every scenario in openspec/changes/limit-credit-amount/specs/** with a test or manual check; account for the actual main specs and inherited Changes in design.md. Find code without a requirement and requirements without code; identify task statuses in tasks.md that lack evidence. Do not edit anything. Report findings with file and line. List unchecked items and do not invent results.',
    },
    nextUse: { href: '#step-05' },
  },
];
