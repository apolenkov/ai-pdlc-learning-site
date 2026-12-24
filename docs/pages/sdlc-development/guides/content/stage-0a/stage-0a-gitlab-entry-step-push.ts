import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    anchor: 'step-09',
    title: 'Commit and push the new change',
    why: 'Push sends saved commits to the GitLab repository. It is a different action from Commit: after Commit, the version exists only on your computer until you Push. For a new branch, VS Code offers Publish Branch. Merge is a separate action: you will need it later to accept the edit into the target branch.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 172" role="img" aria-labelledby="f5-t f5-d" data-narrow="steps"><title id="f5-t">Your branch is pushed to GitLab</title><desc id="f5-d">Saved versions of your branch are pushed from your computer to the selected GitLab repository.</desc><defs><marker id="f5-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"></path></marker><marker id="f5-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"></path></marker><marker id="f5-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"></path></marker><marker id="f5-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"></path></marker></defs><g><rect x="24" y="20" width="492" height="132" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"></rect><text class="course-figure__title" x="44" y="52">Your branch</text><text class="course-figure__small" x="44" y="80">On your computer</text><text class="course-figure__small" x="44" y="104">Saved version</text><text class="course-figure__small" x="44" y="128">Files and history of your personal branch</text></g><text class="course-figure__small course-figure__arrow-label" x="600" y="68" text-anchor="middle">Push: send</text><g><rect x="684" y="20" width="492" height="132" rx="12" fill="#fff6e3" stroke="#c6c9be" stroke-width="1.5"></rect><text class="course-figure__title" x="704" y="52">Your branch</text><text class="course-figure__small" x="704" y="80">In the GitLab repository</text><text class="course-figure__small" x="704" y="104">The same saved version</text><text class="course-figure__small" x="704" y="128">You can open a merge request</text></g><path d="M516 86H684" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#f5-arrow-green)"></path></svg></div><figcaption>Training diagram: Push sends the versions of your separate branch to GitLab; Merge into the main branch is a separate action.</figcaption></figure>',
    },
    actions: [
      'In VS Code: check that Source Control is empty.<br>In the terminal:<pre><code>git status</code></pre>Expected: working tree clean. Otherwise, save your changes before continuing.',
      'In VS Code: select main in the status bar.<br>In the terminal:<pre><code>git switch main</code></pre>The current branch is main; other-boundary is already merged and cannot be used for a new request.',
      'In VS Code: open the integrated terminal; to guarantee fast-forward-only, use the command, not the regular Pull button. If origin is another fork, run only <a href="#pull-accepted-main">getting main from the agreed project</a> Pull instead, then return to creating limit-rows; skip the entire later acceptance step for now.<br>In the terminal:<pre><code>git pull --ff-only</code></pre>main is up to date; if fast-forward is refused, save your state and contact the organizer.',
      'In VS Code: select Create new branch → limit-rows.<br>In the terminal:<pre><code>git switch -c limit-rows</code></pre>A new branch is created from the up-to-date main.',
      'In VS Code: add the item “- No more than 10,000 rows are exported” to “Boundaries” in intent.md and save the file. The new item appears in the editor.',
      'In VS Code: open the intent.md diff in Source Control.<br>In the terminal:<pre><code>git diff -- intent.md</code></pre>Only the added export limit is visible.',
      'In VS Code: select intent.md via Stage Changes.<br>In the terminal:<pre><code>git add intent.md</code></pre>The change is selected for the version.',
      'In VS Code: click Commit with the reason “Add export limit”.<br>In the terminal:<pre><code>git commit -m &quot;Add export limit&quot;</code></pre>A version with the new limit is created.',
      'In VS Code: click <strong>Publish Branch</strong> (publish branch). In GitLab, check the limit-rows branch with the new line; the target main does not have it yet.<br>In the terminal:<pre><code>git push -u origin limit-rows</code></pre>For later pushes of this branch, git push is enough.',
    ],
    gitNote: 'No Git command is needed to edit text in the editor.',
    result:
      'A new branch with the new line has appeared in GitLab; the target main does not have this line yet. After Push, the version stays in GitLab even if you lose your working copy.',
    trouble:
      "If GitLab rejects the Push, check your sign-in, network and write permission. On a 401/403 error or a write denial, stop and ask the project owner for help. Don't push your work to a personal or unfamiliar project.",
    advanced: null,
    links: [['Saving and pushing to GitLab', 'https://docs.gitlab.com/topics/git/commit/']],
    screenshots: [
      {
        src: 'assets/intent-vscode-publish-branch.png',
        previews: [
          {
            src: 'assets/intent-vscode-publish-branch-600.webp',
            width: 600,
          },
          {
            src: 'assets/intent-vscode-publish-branch-1200.webp',
            width: 1200,
          },
        ],
        width: 1440,
        height: 900,
        alt: "The Source Control panel in VS Code: the limit-rows branch with the entry “Add export limit” hasn't been pushed yet, and the Publish Branch button is available. The editor shows intent.md with the new item “No more than 10,000 rows are exported”. The author's name in the screenshot is replaced with “Learner”.",
        caption:
          'Branch limit-rows is committed but not pushed yet: the Publish Branch button runs git push -u origin limit-rows. In the screenshot, the button has not been clicked yet.',
      },
    ],
    nextUse: { href: '#step-10' },
  },
];
