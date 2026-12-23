import { courseStepLabel } from './references.ts';
import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const merge: LearnerStep = {
  title: 'Merge the request and record the output',
  actions: [
    'In GitLab: after current approval under the acceptance rule, accept the request into the personal target branch; first verify the target — the personal step 1 branch. If the architect participated, check design.md. Do not change the shared main branch. The shared rule — <a href="index.html#acceptance-rule">acceptance rule and merge request guide</a>.',
    'In GitLab: before <strong>Merge</strong> uncheck <strong>Delete source branch</strong>, save <code>course/your_login/stage-2-reset</code>, then click Merge. In Jira, record the link to the merged request and the outcome: course step 2 edits merged into the personal course step 1 branch <code>course/your_login/stage-1-error-result</code>; the reviewed course step 2 source branch is kept as the basis for course step 3.',
    'In VS Code: next, you create the step 3 branch in the same folder from the merged step 2 branch, so stay on <code>course/your_login/stage-2-reset</code>. Check that Source Control is empty; detailed diagnostics are in the “Advanced option” help.',
  ],
  why: `Your fork does not block a merge without approval: check the approval against the acceptance rule. Next comes step ${courseStepLabel('3')}, then step ${courseStepLabel('4')}, then step ${courseStepLabel('5')}.`,
  gitNote: 'You do not need a Git command to record the result in Jira.',
  result: `Jira records the merged request and the kept branch <code>stage-2-reset</code> is the input to step ${courseStepLabel('3')}. Accepted model edits become part of the same cumulative result, and people must check them before the request is accepted.`,
  links: [],
  trouble:
    "If the version changed after the model's review, the earlier approval does not cover the new edits. Request a re-review; use @ to ask the product owner to revoke the approval and approve the latest version again. If the branch <code>course/your_login/stage-2-reset</code> was deleted on the server anyway, restore it from the local branch: <code>git push origin course/your_login/stage-2-reset</code>. If the merge request is unavailable or the branch shows someone else's result, stop and check the branches; do not force push and do not use main.",
  advanced:
    '<p>In GitLab: Merge and logging the result in Jira stay in the browser after the latest version is approved; do not change shared main. Diagnostics on the accepted branch:</p><ol><li>In VS Code: update origin. In Terminal:<pre><code>git fetch origin</code></pre></li><li>In VS Code: when the organizer asks, open the latest commit. In Terminal:<pre><code>git rev-parse HEAD</code></pre>You will see the full identifier.</li><li>In VS Code: check upstream. In Terminal:<pre><code>git rev-parse --abbrev-ref --symbolic-full-name @{upstream}</code></pre>Expected <code>origin/course/your_login/stage-2-reset</code>; if you get an error or a different name, check with the organizer.</li><li>In VS Code: check the branch and confirm Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>## course/your_login/stage-2-reset...origin/course/your_login/stage-2-reset</code> with no file lines and no suffix in square brackets. If you see <code>[ahead N]</code>, <code>[behind N]</code>, <code>[ahead N, behind M]</code>, a missing upstream, or a different branch name, stop the submission and send the output to the organizer. After Merge, the local step 1 target branch does not update on its own; only the step 2 source branch is checked here.</li><li>In GitLab: check both personal branches in Repository → Branches. In Terminal:<pre><code>git ls-remote --heads origin course/your_login/stage-2-reset course/your_login/stage-1-error-result</code></pre>Expect two lines with IDs and branch names. The two IDs do not need to match.</li></ol>',
  screenshots: [
    {
      src: 'assets/gitlab-mr-before-merge.png',
      previews: [
        {
          src: 'assets/gitlab-mr-before-merge-600.webp',
          width: 600,
        },
        {
          src: 'assets/gitlab-mr-before-merge-1200.webp',
          width: 1200,
        },
      ],
      width: 2000,
      height: 560,
      alt: 'The MR merge block in GitLab: the Approve button, the Ready to merge status, and the Merge button; below, it says the saved version will go into the personal course step 1 branch.',
      caption: `The button <strong>Merge</strong> (“Merge”) only after the latest version is approved under the acceptance rule. The line under the checkboxes shows the merge into the personal course step 1 branch; clear <strong>Delete source branch</strong> (delete the source branch) so that the accepted course step 2 branch stays as the baseline for step ${courseStepLabel('3')}.`,
    },
  ],
  figure: {
    html: `<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 150" role="img" aria-labelledby="r2-close-t r2-close-d" data-narrow="steps"><title id="r2-close-t">Approval → accept step 2 → keep the input</title><desc id="r2-close-d">After a person approves the latest version, the author uses Merge to merge the request into their personal step 1 branch, keeps the step 2 source branch, and saves one link to the accepted request in Jira. The next practice continues from step 2.</desc><defs><marker id="r2-close-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">Latest version reviewed</text><text class="course-figure__small" x="36" y="74">Product owner — approval</text><text class="course-figure__small" x="36" y="94">Analyst, Tech lead — comments</text><text class="course-figure__small" x="36" y="114">✓ Architect — if involved</text></g><g><rect x="430" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="450" y="52">Accept step 2 → step 1 branch</text><text class="course-figure__small" x="450" y="82">Merge — accept the changes in your fork</text><text class="course-figure__small" x="450" y="106">Delete source branch: uncheck</text></g><g><rect x="844" y="20" width="340" height="110" rx="12" fill="#e3f0ea" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="864" y="52">Jira · input for the next block</text><text class="course-figure__small" x="864" y="82">One link to the merged request</text><text class="course-figure__small" x="864" y="106">stage-2-reset · no changes</text></g><path d="M356 95H430" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-close-arrow)"/><path d="M770 95H844" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-close-arrow)"/></svg></div><figcaption>Stay on the accepted course step 2 branch: you need its result for course step 3. Next is step ${courseStepLabel('3')}.</figcaption></figure>`,
  },
  nextUse: { href: 's3-openspec.html', label: 'Change with OpenSpec' },
};
