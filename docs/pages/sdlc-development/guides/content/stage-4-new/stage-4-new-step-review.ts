import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Independent review and approval',
    why: "A new Kilo task does not inherit the author's reasoning and can find a missed source. After fixes, people review the work and the decision owner accepts the result; the model does not replace their approval.",
    actions: [
      'Open a new Kilo task with no history in the same working copy and give it the independent review prompt below. Fix the comments in the original Kilo task, then repeat the independent review.',
      'Check the structure of the change. In the terminal:<pre><code>openspec validate add-monthly-payment --strict</code></pre>You will see the line <code>Change &#39;add-monthly-payment&#39; is valid</code>; on errors, the file and rule number.',
      'For each action, use either the UI or the terminal, not both in a row. <span id="save-changes"></span>In VS Code: in Source Control, check the file list, including new files. In the terminal:<pre><code>git status --short --untracked-files=all</code></pre>Only the intent and the add-monthly-payment files should appear. The environment was committed separately. If you see unrelated changes, stop and address them separately.',
      'In VS Code: choose Stage Changes only for <code>intents/intent-0-monthly-payment.md</code> and <code>openspec/changes/add-monthly-payment</code>. The environment was already saved in the setup step. In the terminal:<pre><code>git add intents/intent-0-monthly-payment.md openspec/changes/add-monthly-payment</code></pre>The intent and the first change will appear in Staged Changes.',
      'In VS Code: read every file in Staged Changes. In the terminal:<pre><code>git diff --cached</code></pre>You can see the full content of the new documents, only ADDED requirements, and open tasks; if anything differs, fix the file and repeat Stage Changes.',
      'In VS Code: click Commit with the message <code>docs: describe the first payment calculation</code>. In the terminal:<pre><code>git commit -m &quot;docs: describe the first payment calculation&quot;</code></pre>A commit has been created in the personal branch.',
      'In VS Code: click Publish Branch or Push to origin, not Sync Changes. In the terminal:<pre><code>git push -u origin course/&lt;LOGIN&gt;/stage-4-new</code></pre>Substitute your username. The branch is published in your fork; if prompted to force push, stop and contact the organizer.',
      'In GitLab: in your fork, open Merge requests → New merge request; source — <code>course/&lt;LOGIN&gt;/stage-4-new</code>, target — <code>main</code> of the same fork. In the Commits and Changes tabs, check the latest version and files. Result: an open MR with reviewed documents.',
      'In GitLab: assign one Reviewer — the product owner; they check the request and press <strong>Approve</strong>. Invite the analyst (meaning and completeness) and tech lead (feasibility) with @-mentions in Overview and list their required comments in the MR description. The architect joins on triggers or a dispute; there are no triggers here. An MR author does not approve their own request; if the author is the product owner, ask the organizer to separate the roles. One product owner approval and comments from the analyst and tech lead on the current version are required; details — <a href="s2-review.html#acceptance-rule">acceptance rule and merge request guide</a>.',
      'If edits were needed, repeat <a href="#save-changes">commit and push commands</a> to the same branch. In GitLab: click Re-request review for the assigned Reviewer, and call the others again via @ with a link to the new commit. Update the required comments and get approval for the new version; if the previous approval is still in place, ask the owner to revoke it and click Approve again.',
      'In GitLab: once the latest version is approved and all comments are resolved, click Merge into main of your fork; if you lack merge rights, the organizer does it. Expected status: Merged; do not edit the accepted revision any further.',
      'A model review does not count as human approval. Without the product owner\'s approval, the MR is not accepted. After acceptance, hand the change over to the developer: code, acceptance, and <code>openspec archive add-monthly-payment</code> are done in the development stage; details are in <a href="#implementation">the “After acceptance” block</a>.',
    ],
    links: [],
    example: {
      label: 'Independent review · new Kilo task',
      content:
        "Compare every ADDED requirement and scenario in openspec/changes/add-monthly-payment/specs/credit-calculator/spec.md with intents/intent-0-monthly-payment.md and the product owner's answers in openspec/changes/add-monthly-payment/proposal.md.\nFind requirements without a source and questions without answers. Check that implementation tasks in tasks.md remain open.\nDo not edit anything. Report findings with the file and line; for each, explain which source is missing or what the text contradicts.",
      i18nPre: 'prompt',
    },
    gitNote: 'Approving and merging in GitLab requires no Git command.',
    result:
      'The first change has been accepted with independent review and human approval; implementation is still ahead.',
    trouble:
      "If the independent task made edits, review them separately and return the review to read-only. If a question for the product owner prevents an unambiguous understanding of the behavior, acceptance waits for the answer; do not hide the question behind the model's approval. If the text has changed, get human approval on the new version.",
    advanced: null,
    nextUse: { href: '#step-06' },
  },
];
