import { approval } from './stage-2-approval.ts';
import { merge } from './stage-2-merge.ts';
import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Commit and push the course step 2 result',
    actions: [
      'In VS Code: in Source Control, open the diff <code>specification.md</code>. In the terminal:<pre><code>git diff -- specification.md</code></pre>Expect only form-reset edits. The five earlier scenarios are kept.',
      'In VS Code: select specification.md via <strong>Stage Changes</strong>. In the terminal:<pre><code>git add specification.md</code></pre>The file appears in Staged Changes.',
      'In VS Code: for a separate start, also select the updated transfer.md; on the regular route, skip this item. In the terminal:<pre><code>git add transfer.md</code></pre>For a separate start, the restored-input details are also selected.',
      'In VS Code: look for whitespace errors in the selected edits. More precisely, in the terminal:<pre><code>git diff --cached --check</code></pre>Empty output means there are no format errors. If messages appear, fix the errors first, then stage the files again.',
      'In VS Code: open each file in <strong>Staged Changes</strong>. In the terminal:<pre><code>git diff --cached</code></pre>All selected edits are visible; transfer.md appears only for a separate start.',
      'In VS Code: click <strong>Commit</strong> with an explanation <code>docs: describe form reset</code>. In the terminal:<pre><code>git commit -m &quot;docs: describe form reset&quot;</code></pre>The reviewed step 2 version is saved.',
      'In VS Code: click <strong>Publish Branch</strong> or <strong>Push</strong> to your fork; <strong>Sync Changes</strong> do not use it. In the terminal:<pre><code>git push -u origin course/your_login/stage-2-reset</code></pre>The branch is published in your fork; upstream points to the origin branch with the same name.',
      'In VS Code: confirm Source Control is empty; in GitLab, open the pushed branch. In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>## course/your_login/stage-2-reset...origin/course/your_login/stage-2-reset</code> with no file lines and no suffix in square brackets. How to save — <a href="p2-git.html#step-04">prep “Markdown, Git, GitLab”: section “Change the document and compare the history”</a>.',
    ],
    why: 'If you forgot what saving a version and the diff between versions mean, open <a href="p2-git.html#step-04">prep “Markdown, Git, GitLab”: section “Change the document and compare the history”</a>. The diff shows exactly what changed; you check what the requirements mean.',
    result:
      'The course step 2 result is committed as a separate reviewed version and published to a personal branch in your fork.',
    links: [],
    trouble:
      'If <code>nothing to commit</code> check that the file is saved. If the push is rejected, check <code>git remote get-url origin</code>. The course step 1 and step 2 branches are in the same corporate fork; do not force push.',
    advanced:
      '<p>The same route via terminal; use it instead of the buttons. Choose UI or terminal for each item.</p><ol><li>In VS Code: open the diff <code>specification.md</code>. In the terminal:<pre><code>git diff -- specification.md</code></pre>Only reset changes are expected; the five step 1 scenarios are preserved.</li><li>In VS Code: select the file via <strong>Stage Changes</strong>. In the terminal:<pre><code>git add specification.md</code></pre></li><li>In VS Code: for a separate start, also select <code>transfer.md</code>; skip this item in the regular route. In Terminal:<pre><code>git add transfer.md</code></pre></li><li>In VS Code: review the selected changes. In Terminal:<pre><code>git diff --cached --check</code></pre>Empty output means there are no format errors. If messages appear, fix the errors first, then stage the files again.</li><li>In VS Code: read Staged Changes. In Terminal:<pre><code>git diff --cached</code></pre></li><li>In VS Code: click <strong>Commit</strong> with an explanation <code>docs: describe form reset</code>. In the terminal:<pre><code>git commit -m &quot;docs: describe form reset&quot;</code></pre></li><li>In VS Code: click <strong>Publish Branch</strong> or <strong>Push</strong> to your fork; <strong>Sync Changes</strong> do not use it. In the terminal:<pre><code>git push -u origin course/your_login/stage-2-reset</code></pre>The branch is published in your fork; upstream points to the origin branch with the same name.</li><li>In VS Code: confirm Source Control is empty; in GitLab, open the pushed branch. In the terminal:<pre><code>git status --short --branch</code></pre>Expected branch stage-2-reset with no file lines or suffixes.</li><li>In VS Code: when the organizer asks, open the latest commit. In Terminal:<pre><code>git rev-parse HEAD</code></pre></li></ol>',
    screenshots: [
      {
        src: 'assets/route-r2-vscode-staged-diff.png',
        previews: [
          {
            src: 'assets/route-r2-vscode-staged-diff-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r2-vscode-staged-diff-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'VS Code Source Control: only specification.md is in Staged Changes and Changes has zero files; a diff view of the added reset rule and scenarios is open.',
        caption:
          'Before committing, check the staged changes: only specification.md is staged, and the Changes section is empty. This screenshot shows the practice project before the commit. Afterwards, check that the branch is published in your fork.',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 150" role="img" aria-labelledby="r2-save-t r2-save-d" data-narrow="steps"><title id="r2-save-t">Review → commit → push step 2</title><desc id="r2-save-d">The author selects only the reset requirements, saves the version, and pushes the personal step 2 branch to their fork.</desc><defs><marker id="r2-save-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">Review the diff</text><text class="course-figure__small" x="36" y="82">specification.md: reset</text><text class="course-figure__small" x="36" y="106">Step 1 scenarios kept</text></g><g><rect x="430" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="450" y="52">Save the version</text><text class="course-figure__small" x="450" y="82">Select file → Commit</text><text class="course-figure__small" x="450" y="106">docs: describe form reset</text></g><g><rect x="844" y="20" width="340" height="110" rx="12" fill="#e3f0ea" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="864" y="52">Push the step 2 branch</text><text class="course-figure__small" x="864" y="82">Publish Branch / Push → your fork</text><text class="course-figure__small" x="864" y="106">Source Control: no changes</text></g><path d="M356 75H430" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-save-arrow)"/><path d="M770 75H844" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-save-arrow)"/></svg></div><figcaption>On a late standalone start, transfer.md is saved as well. Push: <a href="p2-git.html#step-09">prep “Markdown, Git, GitLab”: section “Commit and push a new edit”</a>.</figcaption></figure>',
    },
    nextUse: { href: '#step-06' },
  },
  {
    title:
      'Merge Request from the course step 2 branch into the course step 1 branch, with a line comment',
    actions: [
      'In GitLab: the author opens <strong>Merge requests → New merge request</strong> in your fork: source <code>course/your_login/stage-2-reset</code>, target <code>course/your_login/stage-1-error-result</code>. Check both branches and click <strong>Create merge request</strong>.',
      'In GitLab: add the Jira issue link, the eight expected scenarios, and the checks you actually ran to the request description. In Jira, replace the input link with a single link to this request.',
      'In GitLab: open <strong>Changes</strong>; only step 2 changes on top of your step 1 result are expected. In the field <strong>Reviewers</strong> assign the product owner. Invite the others using @ as described in <a href="index.html#acceptance-rule">the acceptance rule and merge request guide</a>; give the link to the organizer.',
      'In GitLab: the reviewer reads the full file and Changes, clicks the comment button on a specific line, writes what is unclear, why it gets in the way of the review, and what to clarify, then submits the comment.',
      'In VS Code: the author moves the agreed behavior into specification.md in the same step 2 branch. Repeat file selection, the diff check, Commit, and Push using the commands from <a href="#step-05">of the save step</a>. The edit will appear in the same request. In the next step, send it for re-review.',
    ],
    why: 'The request and its source and target branches — <a href="p2-git.html#step-10">prep “Markdown, Git, GitLab”: section “Open a Merge Request for intent.md”</a>. Here both branches are personal and live in your fork; the target is the course step 1 branch, not main.',
    gitNote: 'You do not need a Git command to comment on a line in GitLab.',
    result:
      'The author opened a request from the course step 2 branch into the personal course step 1 branch; the reviewer left a comment on a line, and the author responded with an edit in the same branch.',
    links: [],
    trouble:
      'If your fork has no Merge requests section, turn it on: Settings → General → Visibility, project features, permissions → Merge requests → Save changes. If the merge request shows the original import or the whole history, either the wrong target branch is selected or the branches are published in different repositories. Set the personal course step 1 branch in the same fork as the target instead; if that branch is unavailable, stop and check your fork on the server; do not force push and do not use main.<p>If a comment applies to the whole document, name the section and scenario; do not leave an agreed decision only in the discussion.</p>',
    advanced: null,
    example: {
      label: 'Merge Request branch pair',
      content:
        'source (source branch): course/your_login/stage-2-reset\nbase (target branch): course/your_login/stage-1-error-result\nExpected diff: Step 2 additions on top of the published Step 1.',
      i18nPre: 'template',
    },
    mockup: {
      kind: 'gitlab-new-mr',
      title: 'GitLab · New merge request',
      source: 'demo-learner/ai-pdlc-learning-stage-1 · course/demo-learner/stage-2-reset',
      base: 'demo-learner/ai-pdlc-learning-stage-1 · course/demo-learner/stage-1-error-result',
      caption:
        'Merge requests → New merge request. The source branch (Source) is your new personal course step 2 branch. The target branch (Target; base in the training example) is your previous personal course step 1 branch in the same fork. Replace the fictional values with your own.',
    },
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 150" role="img" aria-labelledby="r2-mr-t r2-mr-d" data-narrow="steps"><title id="r2-mr-t">Step 2 → Merge Request → step 1 branch</title><desc id="r2-mr-d">The request shows only the new step 2 requirements and targets the previous personal branch in the same fork. That branch stays unchanged until the request is accepted.</desc><defs><marker id="r2-mr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">Source · step 2</text><text class="course-figure__small" x="36" y="82">stage-2-reset</text><text class="course-figure__small" x="36" y="106">Saved form reset</text></g><g><rect x="430" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="450" y="52">Request · Merge Request</text><text class="course-figure__small" x="450" y="82">Step 2 requirements only</text><text class="course-figure__small" x="450" y="106">Jira issue link</text></g><g><rect x="844" y="20" width="340" height="110" rx="12" fill="#e3f0ea" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="864" y="52">Target · step 1 branch</text><text class="course-figure__small" x="864" y="82">stage-1-error-result</text><text class="course-figure__small" x="864" y="106">Stays the same until merged</text></g><path d="M356 75H430" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-mr-arrow)"/><path d="M770 75H844" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-mr-arrow)"/></svg></div><figcaption>Open the request and send it for review. Accepting it is a separate action.</figcaption></figure>',
    },
    nextUse: { href: '#step-07' },
  },
  approval,
  merge,
];
