import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    anchor: 'step-10',
    title: 'Open a Merge Request for intent.md',
    why: 'A Merge Request (MR) is a request to review the edits between the source branch and the target branch. The MR does not move the changes; Merge does that later. The project defines the target branch and the reviewers; in this example, the target branch is main.',
    actions: [
      'In GitLab: in the chosen project, open <strong>Merge requests</strong> (merge requests) → <strong>New merge request</strong> (create request). On GitHub, such a request is called a Pull Request. Pull fetches changes from GitLab.',
      'In GitLab: select <strong>Source branch</strong> (source branch) limit-rows and <strong>Target branch</strong> (target branch) main. With a fork, also check the source and target projects. Click <strong>Compare branches and continue</strong> (compare branches and continue).',
      'In GitLab: on the tab <strong>Changes</strong> should contain only the new line of intent.md. In the MR description, state the goal “Add export limit” and how to check it: read the “Boundaries” list in intent.md and compare it with the previous version.',
      'In GitLab: in <strong>Reviewer</strong> (reviewer), choose a colleague and click <strong>Create merge request</strong> (create request). GitLab assigns it a number, for example !1. Save the link: the next steps refer to this MR.',
    ],
    gitNote: "You don't need a Git command to create an MR in GitLab.",
    result:
      "One MR shows the added line, the author's branch and the target main. Under the request title are the branches limit-rows → main, on the right is the Reviewer section, and below are the Commits and Changes tabs.",
    trouble:
      "If the limit-rows branch didn't appear, first check that the Push went to the right project. If the target branch is unclear or you can't create a request, ask the project owner.",
    advanced: null,
    links: [
      [
        'Creating a Merge Request',
        'https://docs.gitlab.com/user/project/merge_requests/creating_merge_requests/',
      ],
    ],
    nextUse: { href: '#step-11' },
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 12 1200 108" role="img" aria-labelledby="flow-step-06-title flow-step-06-desc" data-narrow="steps"><title id="flow-step-06-title">Propose a change</title><desc id="flow-step-06-desc">Branch limit-rows → Create MR → Merge Request !1 → Set target → Target branch main.</desc><defs><marker id="flow-step-06-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="160" y="72" text-anchor="middle">Branch limit-rows</text></g><text class="course-figure__small course-figure__arrow-label" x="380" y="52" text-anchor="middle">Create MR</text><g><rect x="464" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="600" y="72" text-anchor="middle">Merge Request !1</text></g><text class="course-figure__small course-figure__arrow-label" x="820" y="52" text-anchor="middle">Set the target</text><g><rect x="904" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="1040" y="72" text-anchor="middle">Target branch main</text></g><path d="M296 66H464" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-step-06-arrow)"/><path d="M736 66H904" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-step-06-arrow)"/></svg></div><figcaption>Propose a change: limit-rows branch → Create MR → Merge Request !1 → Set target → target branch main.</figcaption></figure>',
    },
  },
  {
    anchor: 'step-11',
    legacyAnchor: 'gitlab-review',
    title: 'Read the comment on the same request',
    why: "Peer review helps find unclear spots in the document. A participant reads the changes and leaves a comment on a line. The product owner's approval does not merge the branches by itself.",
    links: [['How to review in GitLab', 'https://docs.gitlab.com/tutorials/reviews/']],
    actions: [
      'In GitLab: the reviewer opens <strong>Changes</strong> (changes) in the same MR and reads the new item. Sample comment: “What will the user see if there are more than 10,000 rows?”',
      'In GitLab: for a single comment, click <strong>Add comment now</strong> (publish comment). If you used <strong>Start a review</strong> (“Start a review”), finish and publish the review. Only you can see the drafts.',
      'In GitLab: the author reads the published comment and the Merge conditions. A comment, <strong>Approve</strong> (approve) and <strong>Merge</strong> (merge) are different actions. If a colleague has not reviewed the request yet, the outcome is waiting for review. A missing automated check does not mean it passed.',
    ],
    gitNote: 'No Git command is needed to comment on a line in an MR.',
    result: 'The same MR has a clear comment on intent.md; the change is not accepted yet.',
    nextUse: { href: '#step-12' },
    trouble:
      "If the page is unavailable, a draft comment is still pending, or the review status is unclear, don't declare the request ready. Save your work and ask the project owner or the reviewer what to do next.",
    advanced: null,
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 12 1200 108" role="img" aria-labelledby="flow-gitlab-review-title flow-gitlab-review-desc" data-narrow="steps"><title id="flow-gitlab-review-title">Review the document</title><desc id="flow-gitlab-review-desc">Changes in !1 → Comment → Review comment in !1 → Publish → The author sees the comment.</desc><defs><marker id="flow-gitlab-review-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="160" y="72" text-anchor="middle">Changes in !1</text></g><text class="course-figure__small course-figure__arrow-label" x="380" y="52" text-anchor="middle">Comment</text><g><rect x="464" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="600" y="72" text-anchor="middle">Comment in !1</text></g><text class="course-figure__small course-figure__arrow-label" x="820" y="52" text-anchor="middle">Publish</text><g><rect x="904" y="30" width="272" height="72" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__small" x="1040" y="72" text-anchor="middle">The author can see the comment</text></g><path d="M296 66H464" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-gitlab-review-arrow)"/><path d="M736 66H904" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#flow-gitlab-review-arrow)"/></svg></div><figcaption>Review the document: Changes in !1 → Comment → Note in !1 → Publish → The author sees the note.</figcaption></figure>',
    },
  },
];
