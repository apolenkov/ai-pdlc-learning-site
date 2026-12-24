import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Open a merge request (MR) and collect approval',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB:
      "<h4>Option B: course sample</h4><ol><li>In VS Code: click Publish Branch or Push to your fork. In the terminal:<pre><code>git push -u origin course/your_login/stage-3-reset-years</code></pre>The personal branch is published.</li><li>In GitLab: create an MR within the fork from <code>course/your_login/stage-3-reset-years</code> in <code>course/your_login/stage-3-base</code>, not main. Specify the entry mode and the branch with the edits. The training sample's main has 3 requirements and 6 scenarios; recount the contents of the future change and the incomplete tasks from the files. Do not attribute the 8/8 carry-over or the main route's contents to this path. Then use the review, repeat Push and Merge pairs from the main procedure; the acceptance rule is the same.</li></ol>",
    actions: [
      "In VS Code: click <strong>Publish Branch</strong> or <strong>Push</strong> to your fork; do not use force push. In the terminal:<pre><code>git push -u origin course/your_login/stage-3-reset-years</code></pre>The branch is published to your fork's origin.",
      'In GitLab: create <strong>Merge requests → New merge request</strong>: source <code>course/your_login/stage-3-reset-years</code>, target <code>course/your_login/stage-2-reset</code>, not main. Both branches and the merge request must be in the same corporate fork. Check Changes and Commits; give the link to the organizer.',
      'In GitLab, assign the product owner in <strong>Reviewers</strong>. Invite the analyst and tech lead using @. The product owner clicks <strong>Approve</strong>, while the analyst and tech lead leave comments on the latest version via <a href="s2-review.html#acceptance-rule">acceptance rule</a>. The author does not approve their own merge request. If an architect is involved, review design.md.',
      'In VS Code: after fixes, update the contents and links in the table before the new Commit. Repeat the checks and saving with the commands from <a href="#step-07">from the previous step</a>.',
      'In VS Code: push the new commit with the button <strong>Push</strong>. In the terminal:<pre><code>git push</code></pre>The same MR shows the new commit.',
      "In GitLab: After each edit, in Reviewers click <strong>Re-request review</strong> for the product owner. Use @ to notify those who commented. Reply in the threads and click <strong>Resolve thread</strong> after approval. Get the product owner's approval again on the latest version.",
      'In GitLab: After the latest version is approved under the acceptance rule, merge the edits into your personal target branch. Before that, once the comments are resolved, remove <strong>Delete source branch</strong> and click <strong>Merge</strong> into your personal target branch. In the training fork, you perform the merge; in a team, the tech lead (Maintainer) does, <a href="s4-team.html#step-04">how it works in a team</a>. Do not change the shared main. The requirements and plan are accepted, implementation is not done; the change remains active.',
    ],
    gitNote: "You don't need a Git command to approve in GitLab.",
    result:
      'The merge request shows only the course step 3 changes on top of the personal target branch. It was merged after the latest version was approved under the acceptance rule.',
    links: [],
    trouble:
      "If the target branch is <code>main</code>, the diff contains someone else's history, or the branches are in different repositories, fix the direction of the merge request and check your fork's address before review. If there are no reviewers, leave the merge request open: acceptance is pending and course step 3 is not complete; the model and the format check do not replace human approval.",
    advanced:
      '<p>The same order of publishing, review and merge; UI-only actions have an explicit row without a command.</p><ol><li>In VS Code: click <strong>Publish Branch</strong> or <strong>Push</strong> to your fork; do not use force push. In the terminal:<pre><code>git push -u origin course/your_login/stage-3-reset-years</code></pre>The branch is published to your fork\'s origin.</li><li>In GitLab: create <strong>Merge requests → New merge request</strong>: source <code>course/your_login/stage-3-reset-years</code>, target <code>course/your_login/stage-2-reset</code>, not main. Both branches and the merge request must be in the same corporate fork. Check Changes and Commits; give the link to the organizer.</li><li>In GitLab, assign the product owner in <strong>Reviewers</strong>. Invite the analyst and tech lead using @. The product owner clicks <strong>Approve</strong>, while the analyst and tech lead leave comments on the latest version via <a href="s2-review.html#acceptance-rule">acceptance rule</a>. The author does not approve their own merge request. If an architect is involved, review design.md.</li><li>In VS Code: after fixes, update the contents and links in the table before the new Commit. Repeat the checks and saving with the commands from <a href="#step-07">from the previous step</a>.</li><li>In VS Code: push the new commit with the button <strong>Push</strong>. In the terminal:<pre><code>git push</code></pre>The same MR shows the new commit.</li><li>In GitLab: After each edit, in Reviewers click <strong>Re-request review</strong> for the product owner. Use @ to notify those who commented. Reply in the threads and click <strong>Resolve thread</strong> after approval. Get the product owner\'s approval again on the latest version.</li><li>In GitLab: After the latest version is approved under the acceptance rule, merge the edits into your personal target branch. Before that, once the comments are resolved, remove <strong>Delete source branch</strong> and click <strong>Merge</strong> into your personal target branch. In the training fork, you perform the merge; in a team, the tech lead (Maintainer) does, <a href="s4-team.html#step-04">how it works in a team</a>. Do not change the shared main. The requirements and plan are accepted, implementation is not done; the change remains active.</li></ol><ol><li>In GitLab: check the source branch in Repository → Branches. More precisely In the terminal:<pre><code>git ls-remote --heads origin course/your_login/stage-3-reset-years</code></pre>You will see the identifier of the published branch.</li></ol>',
    example: {
      label: 'Merge request fields for the main route',
      i18nPre: 'template',
      content:
        'source: course/your_login/stage-3-reset-years\nbase: course/your_login/stage-2-reset\nmerge into shared main: no',
    },
    screenshots: [
      {
        src: 'assets/gitlab-mr-branches-r3.png',
        previews: [
          {
            src: 'assets/gitlab-mr-branches-r3-600.webp',
            width: 600,
          },
          {
            src: 'assets/gitlab-mr-branches-r3-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1510,
        alt: 'Open merge request for course step 3 in a personal GitLab fork: source branch course/demo/stage-3-reset-years, target branch course/demo/stage-2-reset.',
        caption:
          'Course step 3 merge request inside the fork. Source: the personal course step 3 branch; target: the personal course step 2 branch. The screenshot shows demo branches course/demo/… instead of your course/your_login/…',
      },
    ],
    why: 'Working with the request — <a href="p2-git.html#step-10">preparation “Markdown, Git, GitLab”: section “Open a Merge Request for intent.md”</a>.',
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 178" role="img" aria-labelledby="r3-review-t r3-review-d" data-narrow="cards"><title id="r3-review-t">Approval and comments; architect — based on the criteria</title><desc id="r3-review-d">Reviewers approve the latest version according to the acceptance rule; the architect joins when the criteria apply or in case of a dispute.</desc><g><rect x="24" y="24" width="280" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Product owner ✓</text><text class="course-figure__small" x="44" y="86">“This is what I asked for”.</text><text class="course-figure__small" x="44" y="110">Checks against the intent.</text><text class="course-figure__small" x="44" y="134">The product owner gives approval.</text></g><g><rect x="320" y="24" width="280" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="340" y="56">Analyst ✓</text><text class="course-figure__small" x="340" y="86">Checks meaning and completeness.</text><text class="course-figure__small" x="340" y="110">Verifies all scenarios.</text><text class="course-figure__small" x="340" y="134">A comment is required.</text></g><g><rect x="616" y="24" width="280" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="636" y="56">Tech lead ✓</text><text class="course-figure__small" x="636" y="86">Checks feasibility.</text><text class="course-figure__small" x="636" y="110">Checks requirements and plan.</text><text class="course-figure__small" x="636" y="134">A comment is required.</text></g><g><rect x="912" y="24" width="280" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5" stroke-dasharray="7 5"/><text class="course-figure__title" x="932" y="56">Architect ✓</text><text class="course-figure__small" x="932" y="86">By criteria or in a dispute.</text><text class="course-figure__small" x="932" y="110">Resolves disputes; writes design.md</text><text class="course-figure__small" x="932" y="134">Comments when involved.</text></g></svg></div><p>In your fork, open a merge request from stage-3-reset-years to your personal target branch (main route: stage-2-reset; when starting from the course sample: stage-3-base). Once the latest version is approved under the acceptance rule, merge the changes. The change folder stays active because implementation is not done.</p><figcaption>Training example: course step 3 request fields in a fork.</figcaption></figure>',
    },
    nextUse: { href: '#step-09' },
  },
];
