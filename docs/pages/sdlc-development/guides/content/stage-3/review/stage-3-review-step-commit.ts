import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Review the selected edits and save the version',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB:
      "<h4>Option B: course sample</h4><p>Before the Commit and review, record in the traceability table the actual main state of the course sample and the contents of the future change, without a false 8/8.</p><p>Then follow the same UI/terminal pairs as in the main sequence: select the documents, read the staged diff, check the format and save the version. The specification.md deletion item applies only to the main path. Count the incomplete tasks from your own files, and don't adjust the number to match 12.</p>",
    actions: [
      'In VS Code: before saving the version and the review, fill in <code>docs/course/requirements-traceability.md</code>: the personal branch, requirement sources and links, the actual main specifications and all active changes. For the main route, record 7 requirements, 23 scenarios, 12 incomplete tasks and the 8/8 carry-over. The acceptance record and the accepted version identifier will appear after review only in Jira/MR, not in this table.',
      'In VS Code: in Source Control, select the documents via <strong>Stage Changes</strong>: the step 3 section in AGENTS.md, README.md, the traceability table and the rest of docs/course, settings and the openspec directory. Do not select code, cache, secrets, login or provider settings. In the terminal:<pre><code>git add AGENTS.md README.md docs/course openspec</code></pre>The documents will appear in Staged Changes.',
      'In VS Code: if an updated ai/request.md exists, select it too. In the terminal:<pre><code>if [ -f ai/request.md ]; then git add -- ai/request.md; fi</code></pre>An existing request file is selected. If it is missing, nothing changes.',
      'In VS Code: on the main path, make sure the deletion of specification.md is already in Staged Changes from the previous step. In option B, skip this item. In the terminal:<pre><code>git diff --cached --name-status -- specification.md</code></pre>Expected: a line with D and specification.md. If it is missing, go back to checking the transfer and deleting the file in the previous step.',
      'In VS Code: review whitespace errors in the staged changes. More precisely, in the terminal:<pre><code>git diff --cached --check</code></pre>Expected: empty output; if messages appear, fix the cause and stage the files again.',
      'In VS Code: read each file in <strong>Staged Changes</strong>. In the terminal:<pre><code>git diff --cached</code></pre>Only planning documents are visible, including the file set and links before review. Code does not change. All 12 implementation tasks remain incomplete on the main route.',
      'In the integrated terminal, check the change format:<pre><code>openspec validate add-reset-and-years-term --strict</code></pre>Expected <code>Change &#39;add-reset-and-years-term&#39; is valid</code>; if there is an error, fix it first.',
      'In VS Code: click <strong>Commit</strong> with an explanation <code>docs: describe reset and the term in years</code>. In the terminal:<pre><code>git commit -m &quot;docs: describe reset and the term in years&quot;</code></pre>One verified version of the documents has been saved.',
      'In VS Code: check the commit contents in the history. In the terminal:<pre><code>git show --stat --oneline HEAD</code></pre>The version contains only the expected documents and the deletion of specification.md on the main path.',
      'In VS Code: check that Source Control is empty. In the terminal:<pre><code>git status --short</code></pre>Expected: empty output. Then proceed to publishing the branch.',
    ],
    why: 'On the main path, the selected edits also include deleting specification.md. Skills from <code>.agents/skills/</code> leave out of the selected changes.',
    gitNote: "You don't need a Git command to fill in the table in the editor.",
    result:
      'The course step 3 documents are saved as a reviewed version; the code has not changed, and the implementation tasks are open.',
    links: [],
    trouble:
      "Before committing, open the list of staged changes in Source Control and read the diff of each file. If it includes the application, keys or extra files, unstage only those: secrets give access to other people's data and remain in history once the commit is pushed. Do not commit an unclear state and do not close implementation tasks.",
    advanced:
      "<p>The same order in the root of the working copy on the branch <code>course/your_login/stage-3-reset-years</code>; choose either the UI or the terminal, do not repeat the Commit. Initialization with <code>--tools none</code> does not create the agent instructions directory.</p><ol><li>In VS Code: before saving the version and the review, fill in <code>docs/course/requirements-traceability.md</code>: the personal branch, requirement sources and links, the actual main specifications and all active changes. For the main route, record 7 requirements, 23 scenarios, 12 incomplete tasks and the 8/8 carry-over. The acceptance record and the accepted version identifier will appear after review only in Jira/MR, not in this table.</li><li>In VS Code: in Source Control, select the documents via <strong>Stage Changes</strong>: the step 3 section in AGENTS.md, README.md, the traceability table and the rest of docs/course, settings and the openspec directory. Do not select code, cache, secrets, login or provider settings. In the terminal:<pre><code>git add AGENTS.md README.md docs/course openspec</code></pre>The documents will appear in Staged Changes.</li><li>In VS Code: if an updated ai/request.md exists, select it too. In the terminal:<pre><code>if [ -f ai/request.md ]; then git add -- ai/request.md; fi</code></pre>An existing request file is selected. If it is missing, nothing changes.</li><li>In VS Code: on the main path, make sure the deletion of specification.md is already in Staged Changes from the previous step. In option B, skip this item. In the terminal:<pre><code>git diff --cached --name-status -- specification.md</code></pre>Expected: a line with D and specification.md. If it is missing, go back to checking the transfer and deleting the file in the previous step.</li><li>In VS Code: review whitespace errors in the staged changes. More precisely, in the terminal:<pre><code>git diff --cached --check</code></pre>Expected: empty output; if messages appear, fix the cause and stage the files again.</li><li>In VS Code: read each file in <strong>Staged Changes</strong>. In the terminal:<pre><code>git diff --cached</code></pre>Only planning documents are visible, including the file set and links before review. Code does not change. All 12 implementation tasks remain incomplete on the main route.</li><li>In the integrated terminal, check the change format:<pre><code>openspec validate add-reset-and-years-term --strict</code></pre>Expected <code>Change &#39;add-reset-and-years-term&#39; is valid</code>; if there is an error, fix it first.</li><li>In VS Code: click <strong>Commit</strong> with an explanation <code>docs: describe reset and the term in years</code>. In the terminal:<pre><code>git commit -m &quot;docs: describe reset and the term in years&quot;</code></pre>One verified version of the documents has been saved.</li><li>In VS Code: check the commit contents in the history. In the terminal:<pre><code>git show --stat --oneline HEAD</code></pre>The version contains only the expected documents and the deletion of specification.md on the main path.</li><li>In VS Code: check that Source Control is empty. In the terminal:<pre><code>git status --short</code></pre>Expected: empty output. Then proceed to publishing the branch.</li></ol><ol><li>In VS Code: when the organizer asks, open the latest commit in the history. More precisely In the terminal:<pre><code>git rev-parse HEAD</code></pre>You will see the identifier of the saved version. Record acceptance after review in Jira/MR, not in this version's documents.</li></ol>",
    example: {
      label: 'VS Code integrated terminal · check before saving the version',
      content: 'openspec validate add-reset-and-years-term --strict',
    },
    screenshots: [
      {
        src: 'assets/route-r3-vscode-staged-diff.png',
        previews: [
          {
            src: 'assets/route-r3-vscode-staged-diff-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r3-vscode-staged-diff-1200.webp',
            width: 1200,
          },
        ],
        width: 1229,
        height: 768,
        alt: 'VS Code Source Control: 14 staged changes for course step 3, including the deletion of specification.md and a new OpenSpec change. On the right is the diff of the selected AGENTS.md edits: only the stage rules are replaced, and the general constraints stay the same.',
        caption:
          'Before committing, open the diff of the staged changes: the training example has 14 changes in total, including the deletion of the working specification.md. On the right, only the stage rules in AGENTS.md are replaced; the general constraints remain. The exact set may differ if you updated other training documents.',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 202" role="img" aria-labelledby="r3-save-t r3-save-d" data-narrow="steps"><title id="r3-save-t">The selected changes become a saved version</title><desc id="r3-save-d">The learner selects only the planning documents, reads their diff and saves the version with a message.</desc><defs><marker id="r3-save-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Select the documents</text><text class="course-figure__small" x="44" y="86">AGENTS.md, README.md</text><text class="course-figure__small" x="44" y="110">docs/course and openspec/</text><text class="course-figure__small" x="44" y="134">Deleting specification.md</text><text class="course-figure__small" x="44" y="158">ai/request.md — if it existed.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-save-arrow)"/><g><rect x="432" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Check the diff</text><text class="course-figure__small" x="452" y="86">Source Control → selected file</text><text class="course-figure__small" x="452" y="110">Read every edit.</text><text class="course-figure__small" x="452" y="134">Check the structure; tasks remain open</text><text class="course-figure__small" x="452" y="158">Code and personal settings are not selected.</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-save-arrow)"/><g><rect x="840" y="24" width="336" height="158" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">Save the version</text><text class="course-figure__small" x="860" y="86">The Commit button in VS Code</text><text class="course-figure__small" x="860" y="110">docs: describe reset and term in years</text><text class="course-figure__small" x="860" y="134">Check what the save includes.</text><text class="course-figure__small" x="860" y="158">The list of changes must be empty.</text></g></svg></div><figcaption>How to save versions — <a href="p2-git.html#step-04">preparation “Markdown, Git, GitLab”: section “Change the document and compare the history”</a>; the course step 3 specification is saved here.</figcaption></figure>',
    },
    nextUse: { href: '#step-08' },
  },
];
