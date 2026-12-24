import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Independent model review and human approval',
    why: "A separate task without the draft's history helps find gaps. After the fixes, people review a single current version; a model review does not count as human approval.",
    actions: [
      "Open a new Kilo task without the draft's history. Use a different approved model only if the organizer named it. Send the separate review prompt from the block below.",
      'Validate the change format. In the terminal:<pre><code>openspec validate baseline-current-state --strict</code></pre>You will see the line <code>Change &#39;baseline-current-state&#39; is valid</code>; if there are errors, the file and rule number are shown.',
      'Fix review comments in the original Kilo task. Recheck changed scenarios against the sources. For each next action, choose either the UI or the terminal, not both in a row.',
      '<span id="save-changes"></span>In VS Code, check the file list in Source Control, including new files. In the terminal:<pre><code>git status --short --untracked-files=all</code></pre>Only your baseline-current-state documents and the two verified text exports are expected; the source documents and observations are unchanged. Handle unrelated edits separately.',
      'In VS Code: choose Stage Changes for the change folder and the two exports. In the terminal:<pre><code>git add openspec/changes/baseline-current-state docs/legacy/tz-2021.txt docs/legacy/confluence-page.txt</code></pre>Staged Changes contain only the analysis result and the verified sources.',
      'In VS Code, read every file under Staged Changes. In the terminal:<pre><code>git diff --cached</code></pre>The full contents of new files are visible; the requirements describe the current state, not future changes. If something does not match, fix the file and repeat Stage Changes.',
      'In VS Code, click Commit with the message <code>docs: describe the current state of the calculator</code>. In the terminal:<pre><code>git commit -m &quot;docs: describe the current state of the calculator&quot;</code></pre>The commit has been created on your personal branch.',
      'In VS Code, click Publish Branch or Push to origin, not Sync Changes. In the terminal:<pre><code>git push -u origin course/&lt;LOGIN&gt;/stage-4-legacy</code></pre>Replace this with your username. The branch is published to your fork. If asked to force-push, stop and contact the organizer.',
      'In GitLab, open Merge requests → New merge request in your fork; source — <code>course/&lt;LOGIN&gt;/stage-4-legacy</code>, target: the assigned base branch of the same fork. On the Commits and Changes tabs, check the latest version and the files. Expected: an MR into the assigned base, not into the shared repository.',
      'In GitLab: assign one Reviewer — the product owner; they check the current state and press <strong>Approve</strong>. Invite the analyst (meaning and completeness) and tech lead (feasibility) with @-mentions in Overview and list their required comments in the MR description. The architect joins on triggers or a dispute between the analyst and tech lead; the architect resolves the dispute. An MR author does not approve their own request; if the author is the product owner, ask the organizer to separate the roles. One product owner approval and comments from the analyst and tech lead on the current version are required; details — <a href="s2-review.html#acceptance-rule">acceptance rule and merge request guide</a>.',
      'If changes are needed, repeat <a href="#save-changes">the save and push commands</a> to the same branch. In GitLab, click Re-request review for the assigned Reviewer, then invite the others again with @ and a link to the new commit. Update the required comments and get approval for the new version. If the previous approval remains, ask the owner to remove it and click Approve again.',
      'In GitLab: after the latest version is approved and comments are resolved, click Merge into the assigned base branch of your fork; if you lack merge rights, the organizer does it. Expected status: Merged; do not edit the accepted revision afterward.',
      'A model review does not count as human approval. The model does not give approval. After acceptance, hand baseline-current-state over to the developer or organizer: they archive it at the development stage right after acceptance; this is not a course step.',
    ],
    example: {
      label: 'Independent review · new Kilo task',
      i18nPre: 'prompt',
      content:
        "Independently review openspec/changes/baseline-current-state/. Compare every ADDED requirement and scenario with docs/legacy/*, observed-2026.md, and the discrepancy table in proposal.md.\nFind requirements without a source and sources without requirements. Check that the current state has not been replaced by future constraints or fixes, and that unresolved questions remain open.\nDo not edit anything. Report each finding with its file and line; name the source and explain the discrepancy. Do not approve anything on anyone else's behalf.",
    },
    links: [['Acceptance rule', 's2-review.html#acceptance-rule']],
    gitNote: 'You do not need to run a Git command to approve and merge in GitLab.',
    result:
      'Independent review comments are resolved; the product owner, analyst, and tech lead have accepted the latest version. The architect was involved when triggers applied or in case of disagreement. Archiving is done by the developer or organizer at the development stage; this is not a step of the analysis course.',
    trouble:
      'If the new task did not receive the sources, the review is incomplete: provide the document texts, observations, and decision table. If the requirements changed after approval, get approval again on the latest version. While a product owner question is open, do not declare the change accepted.',
    advanced: null,
    nextUse: { href: '#step-07' },
  },
];
