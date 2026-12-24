import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    anchor: 'step-12',
    legacyAnchor: 'gitlab-feedback',
    title: 'Fix intent.md in the same branch',
    why: 'The fix stays part of the same Merge Request. A new Commit in the source branch updates the request. After the Push, make sure you review the latest version.',
    links: [
      ['Comments and re-review', 'https://docs.gitlab.com/user/project/merge_requests/reviews/'],
    ],
    actions: [
      'In VS Code: in the same limit-rows branch, replace the item with “- If there are more than 10,000 rows, the system suggests narrowing the filter”, save intent.md and check the diff in Source Control.<br>In the terminal:<pre><code>git diff -- intent.md</code></pre>',
      'In VS Code: select intent.md via <strong>Stage Changes</strong>.<br>In the terminal:<pre><code>git add intent.md</code></pre>Staged Changes contains only intent.md.',
      'In VS Code: make <strong>Commit</strong> with the reason “Clarify behavior above the limit” (Clarify behavior above the limit).<br>In the terminal:<pre><code>git commit -m &quot;Clarify behavior above the limit&quot;</code></pre>A commit with the fix is created.',
      'In VS Code: click <strong>Push</strong> (send).<br>In the terminal:<pre><code>git push</code></pre>The same MR is updated; the new wording is visible in Changes.',
      'In GitLab: open the same MR, check the wording in Changes and reply to the comment. Do not create a second request. If the reviewer asked for another review, click <strong>Re-request review</strong> (request review again) next to their name; once agreed, click <strong>Resolve thread</strong> (resolve thread). Under the project rules, approval and comments must apply to the latest version.',
    ],
    gitNote:
      'No Git command is needed to reply to a comment, resolve a thread, or request another review in GitLab.',
    result:
      'The same MR is updated; the new wording is visible in the diff and in the reply to the reviewer.',
    nextUse: { href: '#step-13' },
    trouble:
      "If the Push is rejected, keep your changes on your computer and contact the organizer. Don't overwrite the branch. In this course, you roll back only with a new Commit via git revert. An MR conflict happens when two branches change the same line of intent.md, such as the export limit: once the first branch is accepted, the second one has a conflict. Course rule: one branch, one person, one change. Don't edit someone else's branch without asking. For this text example, use only the GitLab editor:<ol><li>In GitLab: open your MR → Overview → <strong>Resolve conflicts</strong> (resolve conflicts). You will see the conflicting lines.</li><li>In GitLab: agree on the final wording with the product owner and the reviewer in an MR comment. Continue only after they reply; if the meaning is disputed, do not decide on your own.</li><li>In GitLab: click <strong>Edit inline</strong> (edit inline), keep the agreed text and delete the markers <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code>=======</code>, <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code>. The editor keeps one agreed version of each conflicting line.</li><li>In GitLab: enter the reason “Agree on the export limit line” and click <strong>Commit to source branch</strong> (save to source branch). GitLab creates a merge commit of the target branch into your source branch; the MR itself is not accepted yet.</li><li>In GitLab: check Changes, that there is no conflict message, and the new version in Commits; request another review with <strong>Re-request review</strong>. Approval and checks are required for this new version specifically.</li></ol>After you resolve it in the browser, your copy on the computer still has the old history.<ol><li>In VS Code: in your branch, check that Source Control is empty. In the terminal:<pre><code>git status</code></pre>Working tree clean; otherwise, save your work and contact the organizer.</li><li>In VS Code: in the same source branch, choose Pull; to fast-forward without a new commit, use the terminal:<pre><code>git pull --ff-only</code></pre>The copy now has the conflict-resolution entry, and intent.md contains the agreed text.</li></ol>If Resolve conflicts is unavailable or Pull is rejected, send the organizer the MR link and the message text. Do not keep editing on top of an outdated copy.",
    advanced: null,
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 12 1200 108" role="img" aria-labelledby="flow-gitlab-feedback-title flow-gitlab-feedback-desc" data-narrow="steps"><title id="flow-gitlab-feedback-title">Update the same request</title><desc id="flow-gitlab-feedback-desc">Fixed intent.md → Commit → New entry in limit-rows → Push → Same !1 updated.</desc><defs><marker id="flow-gitlab-feedback-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="160" y="72" text-anchor="middle">Fixed intent.md</text></g><text class="course-figure__small course-figure__arrow-label" x="380" y="52" text-anchor="middle">Commit</text><g><rect x="464" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="600" y="72" text-anchor="middle">New entry in limit-rows</text></g><text class="course-figure__small course-figure__arrow-label" x="820" y="52" text-anchor="middle">Push</text><g><rect x="904" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="1040" y="72" text-anchor="middle">The same !1 is updated</text></g><path d="M296 66H464" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-gitlab-feedback-arrow)"/><path d="M736 66H904" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-gitlab-feedback-arrow)"/></svg></div><figcaption>Update the same request: fixed intent.md → Commit → new entry in limit-rows → Push → same !1 updated.</figcaption></figure>',
    },
  },
  {
    anchor: 'step-13',
    legacyAnchor: 'gitlab-merge',
    title: 'Accept the reviewed change',
    why: "Approve and Merge are different actions. Approval confirms the review; Merge moves the accepted edits into the target branch. A member with the required permissions does this once the project's conditions are met. This is Merge after an MR: it runs in GitLab, unlike the merge on your computer in step 7.",
    links: [
      ['GitLab approval rules', 'https://docs.gitlab.com/user/project/merge_requests/approvals/'],
    ],
    actions: [
      "In GitLab: in the same MR, check the latest version of intent.md, that every published comment has been addressed, the reviewer's approval and the required automated checks.",
      'In GitLab: the reviewer opens the latest version of the MR and clicks <strong>Approve</strong> (approve); if the MR author is not allowed to approve their own MR, another assigned member approves it.',
      'In GitLab: once the conditions are met, a member with the required rights clicks <strong>Merge</strong> (merge). If you lack the rights or there is no review, note the expected action.',
      'In GitLab: check the status <strong>Merged</strong> (merged) and intent.md in main: an item about suggesting a narrower filter has appeared. Main on your computer will update in the next step.',
    ],
    gitNote: 'No Git command is needed to approve and merge an MR in GitLab.',
    result:
      'The MR is in the Merged state, and main of the GitLab project now contains the item about the suggestion to narrow the filter. If the merge is still pending, name the missing check or member.',
    nextUse: { href: '#step-14' },
    trouble:
      "If there is no Merge button, the status isn't ready, or a required approval is missing, don't work around the restriction. Hand the request over to the project owner or a member with the required permissions.",
    advanced: null,
    screenshots: [
      {
        src: 'assets/intent-gitlab-ready-to-merge.png',
        width: 1722,
        height: 512,
        alt: "Part of Merge Request !1: the label Approval is optional, the Ready to merge status, the line “2 commits and 1 merge commit will be added to main”, and the Merge button. In the screenshot, the author's name is replaced with “Learner” (Learner).",
        caption:
          'Ready to merge status in the training project. Course rule: before Merge, get one approval from the product owner and resolve all comments; the project defines which checks apply.',
        previews: [
          {
            src: 'assets/intent-gitlab-ready-to-merge-600.webp',
            width: 600,
          },
          {
            src: 'assets/intent-gitlab-ready-to-merge-1200.webp',
            width: 1200,
          },
        ],
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 12 1200 108" role="img" aria-labelledby="flow-gitlab-merge-title flow-gitlab-merge-desc" data-narrow="steps"><title id="flow-gitlab-merge-title">Accept the reviewed text</title><desc id="flow-gitlab-merge-desc">Approval and checks → Conditions met → Member with Merge permission → Merge after MR → !1 merged into main.</desc><defs><marker id="flow-gitlab-merge-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="160" y="72" text-anchor="middle">Approval and checks</text></g><text class="course-figure__small course-figure__arrow-label" x="380" y="52" text-anchor="middle">Conditions met</text><g><rect x="464" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="600" y="72" text-anchor="middle">Member with Merge permission</text></g><text class="course-figure__small course-figure__arrow-label" x="820" y="52" text-anchor="middle">Merge after MR</text><g><rect x="904" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="1040" y="72" text-anchor="middle">!1 merged into main</text></g><path d="M296 66H464" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-gitlab-merge-arrow)"/><path d="M736 66H904" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-gitlab-merge-arrow)"/></svg></div><figcaption>Accept the reviewed text: approval and checks → conditions met → participant with Merge permission → Merge after MR (in GitLab) → !1 merged into main.</figcaption></figure>',
    },
  },
];
