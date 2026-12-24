import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Create a requirements branch after a successful setup',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 152" role="img" aria-labelledby="r4branch-t r4branch-d" data-narrow="steps" ><title id="r4branch-t">New branch from the issued base</title><desc id="r4branch-d">Your requirements branch is created from the verified issued base; the code folder stays unchanged.</desc><defs><marker id="r4branch-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"/></marker><marker id="r4branch-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker><marker id="r4branch-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"/></marker><marker id="r4branch-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"/></marker></defs><g><rect x="24" y="32" width="450" height="100" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="44" y="64" >Issued base</text><text class="course-figure__small" x="44" y="90" >IMPORT_BASE_BRANCH</text><text class="course-figure__small" x="44" y="112" >version number verified before changes</text></g><path d="M474 82H624" fill="none" stroke="#a86716" stroke-width="2.5" marker-end="url(#r4branch-arrow-amber)"/><text class="course-figure__small" x="549" y="64" text-anchor="middle">new branch</text><g><rect x="624" y="32" width="552" height="100" rx="12" fill="#fff6e3" stroke="#a86716" stroke-width="1.5"/><text class="course-figure__title" x="644" y="64" >Requirements branch</text><text class="course-figure__file" x="644" y="90" >course/&lt;LOGIN&gt;/stage-4-amount-limits</text><text class="course-figure__small" x="644" y="112" >requirements only; we do not touch the code</text></g></svg></div><figcaption>Training diagram: assigned base → your branch for requirements edits.</figcaption></figure>',
    },
    actions: [
      'Create the requirements branch in the same requirements folder only after the skill reports success. For each action, choose either VS Code or the terminal, not both. Replace <code>&lt;LOGIN&gt;</code> with your login.<br>In VS Code: click the branch name at the bottom left → <strong>Create new branch</strong> (Create Branch) → enter <code>course/&lt;LOGIN&gt;/stage-4-amount-limits</code>.<br>In the terminal:<pre><code>git switch -c course/&lt;LOGIN&gt;/stage-4-amount-limits</code></pre>In VS Code, the new branch name appears in the bottom left; the terminal reports the switch to the new branch.',
      'Check the branch and make sure the requirements working copy is clean.<br>In VS Code: the bottom left should show the name <code>course/&lt;LOGIN&gt;/stage-4-amount-limits</code>, with the changes list in Source Control empty.<br>In the terminal:<pre><code>git status --short --branch</code></pre>Expected: only the line <code>## course/&lt;LOGIN&gt;/stage-4-amount-limits</code> with your login, with no file lines. If the branch name is different or the change list is not empty, do not continue: show the result to the organizer.',
      'In VS Code: continue the previous model session from the same requirements folder; after a break, open the Kilo panel and continue the existing conversation. Do not repeat setup that has already succeeded, and do not open the service snapshot as the working project.',
    ],
    why: 'The branch is created from the issued base in the same requirements folder; it is not a code branch and not permission to implement.<br>If you have forgotten what a branch is (your own track for edits) — <a href="p2-git.html#step-06">the “Create a branch for another boundary” step of the “Markdown, Git, GitLab” preparation</a>.',
    links: [],
    gitNote: 'No Git command is needed to continue the conversation in Kilo.',
    result:
      'A requirements branch has been created from the assigned base; the prepared working copy of the code stays without a branch and clean.',
    trouble:
      'If the full setup is not complete, the requirements folder or the current version has changed, or the branch already exists, stop. Do not switch the code working copy and do not create a change until the branch is checked.',
    advanced:
      '<details class="beginner-extra"><summary>Via the terminal · requirements folder root</summary><div class="beginner-extra__body"><p>Open the VS Code integrated terminal at the root of the same requirements folder. Use the terminal lines from the “Create a branch” and “Check the branch” items of this step. First create the branch, then check its name and that the working copy is clean. If you already created the branch through VS Code, you do not need to create it again; go to the check.</p></div></details>',
    screenshots: [
      {
        src: 'assets/route-r4-vscode-create-branch.png',
        previews: [
          {
            src: 'assets/route-r4-vscode-create-branch-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r4-vscode-create-branch-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1000,
        alt: 'The VS Code branch creation palette: course/demo/stage-4-amount-limits is entered in the field, and the Create new branch item is highlighted.',
        caption:
          'Creating the requirements branch in VS Code: the assigned base is the training branch course/qa/stage-4-new-code-base. The demo name course/demo/stage-4-amount-limits has been typed into the palette, and the “Create new branch” item is highlighted but not selected. Your base is set by the IMPORT_BASE_BRANCH field, and your branch name is your own course/&lt;LOGIN&gt;/stage-4-amount-limits. The screenshot shows only the name selection. It does not confirm that the branch was created or show the result of the preparation.',
      },
    ],
    nextUse: { href: '#step-05' },
  },
];
