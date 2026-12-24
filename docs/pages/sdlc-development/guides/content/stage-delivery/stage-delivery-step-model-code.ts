import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'The model writes the code',
    why: 'The model writes code for all accepted requirements, not only the latest one. The analyst answers questions about what the scenarios mean. Changes are allowed only in the two named folders and within the agreed scope.',
    actions: [
      'Developer — continue in the same model session if it has access to both folders, or open a session in the code folder. The model needs both <code>AGENTS.md</code> and the agreed boundaries of changes. Store does not clone the code itself and does not grant access to the neighboring directory. After separate permission, send the message below with the verified paths and SHA.',
      'Developer — check implementation progress: <strong>How implementation works</strong><ol class="workspace-map__flow"><li>Read the requirements</li><li>Change the code</li><li>Verify with tests and in the browser</li><li>Mark completed tasks</li></ol>People confirm task completion statuses after verification; the model\'s suggestions are not approval or acceptance.',
      "Analyst — answer the model's questions about what the accepted scenarios mean. If a new product decision is needed, go back to the product owner; do not decide anything for them.",
    ],
    result:
      'The model showed the code and test diff, the results and the unverified items separately for the two repositories.',
    trouble:
      'If the model finds a contradiction, clarify it together against the accepted change. Do not rewrite the source specifications or the pinned service version; do not discard unfinished work.',
    links: [],
    advanced: null,
    example: {
      label: 'Next message · only after approval',
      i18nPre: 'prompt',
      content:
        'I authorize implementation of the agreed plan through Apply. Requirements folder: <REQUIREMENTS_ROOT>; planning SHA: <PLANNING_SHA>. Code folder: <CODE_ROOT>; source service SHA: <SERVICE_SHA>.\nRead AGENTS.md in both folders, check the branches, git status, repository root, and pointer from the code folder. Stop if anything differs or there are unknown changes. Work in a personal code branch from the verified service SHA; do not discard existing work.\nImplement the full cumulative contract from main specs and active Changes, including dependencies. In the full route, these are add-reset-and-years-term, add-payment-summary, and limit-credit-amount. If a Change is missing, do not invent it. Replacements in a dependent Change take precedence over the expectations they replace; do not rewrite the original specs.\nChange code and tests only in the code folder. In the requirements folder, mark tasks.md complete only after checks confirm the corresponding tasks; do not change other planning files, the pinned service version, or .workspace snapshots.\nCheck the final scenarios and map each one to a test or browser check. The number of automated tests is not the number of scenarios; green tests and checkmarks alone do not prove acceptance. Show unchecked items and do not claim they are complete. Run npm run check in the code folder and the relevant requirements checks.\nAt the end, show changes and results separately for the two repositories. Without separate authorization, do not commit, push, merge, archive, sync, or delete folders.',
    },
    nextUse: { href: '#step-04' },
  },
];
