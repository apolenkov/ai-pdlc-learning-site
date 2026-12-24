import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

const branchActions = [
  "For each action, choose UI or terminal, and don't repeat the action the other way. In VS Code: open the same folder from steps 1–2 and check the accepted branch <code>course/your_login/stage-2-reset</code> and an empty Source Control.<br>In the terminal:<pre><code>git status --short --branch</code></pre>Expected: stage-2-reset with no file changes; if the state differs, check with the organizer before creating the branch.",
  'In VS Code: click the branch name → <strong>Create new branch</strong> → <code>course/your_login/stage-3-reset-years</code>.<br>In the terminal:<pre><code>git switch -c course/your_login/stage-3-reset-years</code></pre>A personal branch has been created from the accepted course step 2 result.',
  'In VS Code: after creating it, check the name <code>course/your_login/stage-3-reset-years</code> and an empty Source Control.<br>In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>## course/your_login/stage-3-reset-years</code> with no file changes. Your specification.md remains in the same folder; you can move on to changing the stage rules.',
];

export const steps: LearnerStep[] = [
  {
    title: 'Create your own branch from the course step 2 result',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB:
      "<h4>Option B: start from the course step 3 sample</h4><p>The training sample is a prepared entry point with the application and its own verifiable state, not your history from course steps 1–2. For each action, choose UI or terminal; do not do both in a row.</p><ol><li>In GitLab: open the sample and click Fork → your namespace → Create fork. Your fork is created.</li><li>In VS Code: select Git: Clone, your fork's URL and the destination folder. In the terminal:<pre><code>git clone https://gitlab.example.invalid/your_login/ai-pdlc-learning-stage-3.git</code></pre>You will see the new folder ai-pdlc-learning-stage-3 with files and history.</li><li>In VS Code: open the new folder via File → Open Folder. In the terminal, from the parent folder:<pre><code>cd ai-pdlc-learning-stage-3</code></pre>You will see the terminal prompt with the folder name.</li><li>In VS Code: find the commit in Source Control Graph <code>17d105dc714948f317ef78804df1eec38f3acf8d</code>. Choose Checkout (Detached) to open that commit, then Git: Create Branch... and enter <code>course/your_login/stage-3-base</code>.<br>In the terminal:<pre><code>git switch -c course/your_login/stage-3-base 17d105dc714948f317ef78804df1eec38f3acf8d</code></pre>You will see a message about switching to the new branch.</li><li>Install the project dependencies. In the terminal:<pre><code>npm ci</code></pre>You will see the packages install without errors.</li><li>Run the project check. In the terminal:<pre><code>npm run check</code></pre>You will see a successful check result.</li><li>In VS Code: click Publish Branch and select your fork origin. In the terminal:<pre><code>git push -u origin course/your_login/stage-3-base</code></pre>You will see the push output lines.</li><li>In VS Code: click the branch name → Create new branch → course/your_login/stage-3-reset-years. In the terminal:<pre><code>git switch -c course/your_login/stage-3-reset-years</code></pre>You will see a message about switching to the new branch.</li><li>In VS Code: check the branch name in the status bar and that Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>You will see the name stage-3-reset-years and an empty list of changes.</li></ol><p>After the commands, follow the training sample README from the section “Check the baseline” (“Check the initial state”) and continue this guide from the change of stage rules. Further along the route, transferring the eight scenarios and deleting specification.md do not apply to the sample — record the set of requirements and the counts only from its actual files.</p>",
    actions: branchActions,
    why: 'Your own branch inherits the accepted version from course step 2. Working with the branch — <a href="p2-git.html#step-06">preparation “Markdown, Git, GitLab”: section “Create a branch for another boundary”</a>.',
    gitNote: "You don't need a Git command to create a fork in GitLab.",
    result:
      'Personal branch <code>course/your_login/stage-3-reset-years</code> created from a verified starting state; the change list is empty.',
    links: [],
    trouble:
      'If the status bar shows a different branch or the list of changes is not empty, stop; if you are unsure about the source, check the exact saved version in the collapsed “Advanced option” block. Work only in the personal branch <code>course/your_login/stage-3-reset-years</code>; do not substitute main for it; keep the edits and history; do not use force push.',
    advanced: `<p>The same actions from the accepted branch of course step 2. Choose UI or terminal for each item; do not create the branch again.</p><ol>${branchActions.map((action) => `<li>${action}</li>`).join('')}</ol><p>HEAD is the latest saved version of the selected branch. Only if you doubt the source, and before creating the branch: in GitLab, open the last reviewed commit of the accepted step 2 MR and copy its SHA.<br>In the terminal:<pre><code>git rev-parse HEAD</code></pre>The identifier must match the reviewed commit; if they differ, save the current state and contact the organizer.</p>`,
    screenshots: [
      {
        src: 'assets/route-r3-vscode-create-branch.png',
        previews: [
          {
            src: 'assets/route-r3-vscode-create-branch-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r3-vscode-create-branch-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 620,
        alt: 'VS Code branch palette with the name course/demo/stage-3-reset-years entered and Create new branch selected; the new branch is created from the base course/demo/stage-2-reset.',
        caption:
          'Creating the course step 3 branch in VS Code on top of the accepted course step 2 result: the name course/demo/stage-3-reset-years is entered in the Command Palette, the stage-2-reset branch serves as the base, and the new branch inherits the latest version without looking up its identifier.',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 178" role="img" aria-labelledby="r3-branch-t r3-branch-d" data-narrow="steps"><title id="r3-branch-t">New branch from the accepted step 2 version</title><desc id="r3-branch-d">The learner checks the accepted step 2 branch and that the list of changes is clean, then creates a personal step 3 branch in the same working copy.</desc><defs><marker id="r3-branch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Accepted step 2</text><text class="course-figure__small" x="44" y="86">course/your_login/</text><text class="course-figure__small" x="44" y="110">stage-2-reset</text><text class="course-figure__small" x="44" y="134">Source Control — the list is empty.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-branch-arrow)"/><g><rect x="432" y="24" width="336" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Same folder · VS Code</text><text class="course-figure__small" x="452" y="86">Create new branch</text><text class="course-figure__small" x="452" y="110">We inherit the latest version from step 2.</text><text class="course-figure__small" x="452" y="134">We don\'t download a second copy.</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-branch-arrow)"/><g><rect x="840" y="24" width="336" height="134" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">Your step 3 branch</text><text class="course-figure__small" x="860" y="86">course/your_login/</text><text class="course-figure__small" x="860" y="110">stage-3-reset-years</text><text class="course-figure__small" x="860" y="134">Next: the stage rules.</text></g></svg></div><figcaption>The new branch is created from the verified source in the same working copy — no second copy is downloaded.</figcaption></figure>',
    },
    nextUse: { href: '#step-03' },
  },
];
