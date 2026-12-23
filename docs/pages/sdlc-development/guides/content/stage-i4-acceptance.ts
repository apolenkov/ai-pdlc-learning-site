import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Merge request for intent.md: approval and revision',
    why: 'A merge request (MR) combines a pair of branches, comments and one approval from the product owner. A revision is the hash of the last commit that was approved. The “accepted” status is recorded in the final commit in advance. Until the final Approve it is only a prepared record, not a fact of acceptance: it takes effect after exactly this revision is approved. After the final approval, intent.md is not changed, including the status field; the approval and the SHA are recorded in the MR discussion. Merge is a separate action under the project rules; then Pull updates main. Boundary: request created → approved → merged → main updated.',
    actions: [
      'In GitLab: open the MR and check the branch pair “intent/clear-result into main” and the review participants.',
      'In GitLab: read the comments of the tech lead and the analyst; reply in every thread and close the resolved ones. If the meaning needs changes, the product owner clarifies the text and the analyst saves the changes in the same branch.',
      'In VS Code: once the content is agreed, the analyst changes only the status field in intents/clear-result/intent.md, to “Status: accepted”. This prepares the final version. Acceptance is still pending.',
      'Repeat the linter check from <a href="#step-01">the “Two checks” section</a> on the final file in a separate linter terminal, and check the meaning. You should see intent lint passed (stage1 mode).',
      'In VS Code: in the analyst’s working folder, add only intents/clear-result/intent.md to Staged Changes and check the edits. Commit the final text with the message “Prepare the intent for approval” and send it to the same MR branch with Push; a new MR is not needed.',
      'In GitLab: on the Commits tab, open the last commit and copy the full SHA (40 characters); compare it with the last commit of the MR. If they differ, do not request the final approval.',
      'In GitLab: the analyst clicks ↻ “Re-request review” next to the only assigned Reviewer, the tech lead. In a comment, the analyst @-mentions the product owner and the other participants, gives the full SHA, and asks for final approval. The reviewers check the final text and resolve any remaining threads.',
      'In GitLab: the product owner, who is not the MR author, checks the final revision with “Status: accepted” and clicks Approve; there is one approval. After the final approval, intent.md is not changed, including the status field. Merge is done separately under the project rules; then Pull updates main. Boundary: request created → approved → merged → main updated.',
    ],
    gitNote:
      "Editing the field in the editor, replying in a thread and resolving it, requesting a review, and approving in GitLab don't require a Git command.",
    result:
      "The request is open from the intent/clear-result branch into main, there are no open threads, the product owner's approval is recorded, and the revision (hash) is written down. If a new commit appears after approval, what will you record, and whom will you ask for a new approval?",
    trouble:
      "If a commit appears after approval, the earlier approval doesn't cover it. Repeat the checks and the final approval for the new SHA. If the product owner created the MR or can't see Approve, the organizer checks who authored the request and the GitLab settings. Don't loosen the self-approval restriction. The analyst creates the technical MR, and the product owner stays responsible for the content.",
    advanced:
      '<p>Commands for the final commit, approval and the boundary after Merge. Run them from the analyst’s working copy. Boundary: request created → approved → merged → main updated.</p><ol>' +
      '<li>In VS Code: go back to the analyst\'s working folder with intents/clear-result/intent.md and open a terminal in that folder, not in the course clone.<br>In the terminal: go to the root of the documents repository. Replace the placeholder with your absolute path:<pre><code>cd "&lt;absolute path to the analyst working copy&gt;"</code></pre>The terminal prompt should show the name of the analyst\'s working folder.</li>' +
      '<li>In GitLab: open the MR and check the branch pair “intent/clear-result into main” and the review participants.<br>In the terminal: view the commits on your branch:<pre><code>git log --oneline main..intent/clear-result</code></pre>You should see only the commits for this intent.</li>' +
      '<li>In VS Code: in Source Control, add only intents/clear-result/intent.md to Staged Changes.<br>In the terminal: stage the final version:<pre><code>git add intents/clear-result/intent.md</code></pre>The index contains only the agreed edits to this file.</li>' +
      '<li>In VS Code: open the document in Staged Changes and check the status and every content edit.<br>In the terminal: read the final diff:<pre><code>git diff --cached -- intents/clear-result/intent.md</code></pre>You should see the agreed edits and “Status: accepted”, with no unrelated files.</li>' +
      '<li>In VS Code: click Commit with the message “Prepare intent for approval”.<br>In the terminal: commit the final text:<pre><code>git commit -m "Prepare intent for approval"</code></pre>You should see a new commit. It isn\'t approved yet.</li>' +
      "<li>In VS Code: Source Control → … → Push sends the final commit.<br>In the terminal: update the same MR branch:<pre><code>git push</code></pre>intent/clear-result should be updated. You don't need a new MR.</li>" +
      "<li>In GitLab: on the Commits tab, open the last commit and copy the full SHA (40 characters). Check the final file in Changes. The short hash shown in the interface can vary in length.<br>In the terminal: get the full hash of the last local commit:<pre><code>git rev-parse HEAD</code></pre>Compare it with the last commit in the MR. If they don't match, don't request final approval yet. Check the push and the branch.</li>" +
      '<li>In GitLab: request a re-review from Reviewer — the tech lead, mention the product owner and the participants with @, and give the full SHA. The product owner, who is not the MR author, checks the final revision and clicks Approve. No Git command is needed.</li>' +
      '<li>In GitLab: after approval, a participant with the right permission runs Merge under the project rules; then update main in your working copy. In VS Code: select main. In the terminal:<pre><code>git switch main</code></pre>The current branch is main.</li>' +
      '<li>In VS Code: run Pull from main; to fast-forward without a merge commit, use the terminal. In the terminal:<pre><code>git pull --ff-only</code></pre>You should see fast-forward or Already up to date: main is updated.</li>' +
      '</ol>',
    links: [['How to do a review in GitLab', 'https://docs.gitlab.com/tutorials/reviews/']],
    screenshots: [
      {
        src: 'assets/intent-gitlab-mr-approve.png',
        width: 1757,
        height: 1395,
        alt: "Part of Merge Request !1 in the GitLab practice project. Under the title “Add export limit” are the branches limit-rows into main, the Overview, Commits 2, and Changes 1 tabs, the Approve block, the Ready to merge status with the Merge button, and commit e80077f2 in the discussion. The author's name in the screenshot has been replaced with “Student”.",
        caption:
          "This practice request comes from a different example. Your request will have the branch intent/clear-result. Under the title you can see the branch pair. Below it is Approve, with Merge as a separate button. The discussion shows the commit hash (e80077f2), and that hash is the revision. In the practice project, approval is optional. In your project, the product owner's approval is required.",
        previews: [
          { src: 'assets/intent-gitlab-mr-approve-600.webp', width: 600 },
          { src: 'assets/intent-gitlab-mr-approve-1200.webp', width: 1200 },
        ],
      },
    ],
    nextUse: { href: '#step-05' },
  },
  {
    title: 'Handoff to analysis and life after approval',
    why: "The analyst records the handoff in a comment on the approved MR. The comment states who accepted the work, the link to the MR, the full SHA, the path to intent.md, and the selected change-N. Every analysis change refers to this plan item and to the accepted revision. You don't need copies of the document, because the history is kept in Git. The analysis practice course is a standalone example. Finishing it doesn't mean the handed-off change-N is done. Finishing the intent course means reaching level 3, “In the repository with approval”. The effect is checked at the “Observation” stage, and the course doesn't guarantee it.",
    actions: [
      'In GitLab: after the final approval, the analyst adds a comment on the Overview tab of the same MR, using the “Handoff record” template, and fills in their own link, full SHA, path, and change-N. This records who accepted the intent into analysis. The accepted file stays unchanged.',
      'In GitLab: open the document at the recorded SHA. Check that the selected change-N is in it and that this revision is approved. In your workflow, copy the link to this record, the SHA, the path, and the change-N into the inputs of each related analysis change.',
      "Write up a new need as a new intent record. Don't change the content of an accepted record without the product owner. An agreed edit needs a new commit and approval of the new revision.",
    ],
    gitNote:
      "Recording the handoff in a comment and checking the links in GitLab don't require a Git command.",
    result:
      'The handoff is recorded with the revision, and you understand the rules for life after approval. You can take the analysis course as a standalone practice example without bringing your branch over.',
    trouble:
      "If the revision isn't given, add the full SHA to the handoff comment without changing intent.md. If it doesn't match the approved commit, go back to checking the revision.",
    advanced: null,
    links: [['Standalone analysis practice example', 'p1-zachem.html#step-04']],
    example: {
      label: 'Handoff record (practice template; replace the values with your own)',
      i18nPre: 'template',
      content:
        'Accepted for analysis by: calculator team analyst\nDecision: link to this approved MR\nRevision: e80077f2a3b4c5d6e7f80123456789abcdef0123 (fictional SHA)\nDocument: intents/clear-result/intent.md\nPlan item: change-1 — input error and previous payment\nApproval: the product owner approved this revision; comments are resolved\nSource for the analysis change: this MR, SHA, document path, and change-1',
    },
    nextUse: { href: 'p1-zachem.html', label: 'Preparation for analysis' },
  },
];
