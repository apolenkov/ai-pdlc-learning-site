import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from '../references.ts';

const branchActions: string[] = [
  'In VS Code: open the step 1 folder. From here on, work from the clone root. Choose either the UI or the terminal; do not do the same action twice.',
  'In VS Code: check the branch in the status bar <code>course/your_login/stage-1-error-result</code> and that Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>Expected only <code>## course/your_login/stage-1-error-result...origin/course/your_login/stage-1-error-result</code>, with no file lines. If you see a different branch or changes, open “Advanced option”.',
  'In VS Code: run <strong>Git: Fetch</strong> in the Command Palette. In the terminal:<pre><code>git fetch origin</code></pre>origin information is updated; empty output is fine.',
  'In VS Code: check which server branch yours is linked to (upstream) via <strong>Git: Show Git Output</strong>. In the terminal:<pre><code>git rev-parse --abbrev-ref --symbolic-full-name @{upstream}</code></pre>Expected <code>origin/course/your_login/stage-1-error-result</code>. If upstream is missing or different, stop and check the publication with the organizer.',
  'In VS Code: after Fetch, check the branch again and confirm there are no incoming/outgoing commits in Source Control. In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>## course/your_login/stage-1-error-result...origin/course/your_login/stage-1-error-result</code> with no suffix in square brackets and no file lines. <code>[ahead N]</code> means unpushed commits, <code>[behind N]</code> — behind, <code>[ahead N, behind M]</code> — diverged. If there is a suffix, check the version with the organizer; do not create the step 2 branch yet.',
  'In VS Code: click the current branch name → <strong>Create new branch</strong> → enter <code>course/your_login/stage-2-reset</code>. Or in the terminal:<pre><code>git switch -c course/your_login/stage-2-reset</code></pre>Branch from the reviewed step 1, not main.',
  'In VS Code: check the new branch name and confirm Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>## course/your_login/stage-2-reset</code> with no file lines: the new branch is not published yet. Next, edit <code>specification.md</code>.',
];

export const steps: LearnerStep[] = [
  {
    title: `Input: the branch from step ${courseStepLabel('1')} and a Jira task`,
    actions: [
      'Open the same Intent from course step 1. This step covers the form reset. If the new expectation is not confirmed, clarify it with the product owner and save the answer in the source.',
      'Open your personal course step 2 task in your team\'s project. Do not duplicate an assigned task. If there is no task, create one with the course training epic as its parent and assign it to yourself following the <a href="s1-git.html#step-01">procedure from step 1, “Requirements in Git”</a>. Record the goal: review the draft reset requirement; result: eight scenarios and a merged request from the course step 2 branch into the course step 1 branch.',
      'Open the same folder in VS Code on your published personal course step 1 branch. Make sure specification.md matches <a href="s1-git.html#step-05">the step 1 “Requirements in Git” training sample</a>, and Source Control is empty.',
    ],
    result:
      'Jira records the course step 1 input, the course step 2 goal, and the approval required under the acceptance rule.',
    links: [],
    trouble:
      'If the issue already exists, do not create a duplicate. If the training epic is unavailable, ask the organizer which parent to use and do not create a new epic.',
    advanced: null,
    example: {
      label: 'Jira description',
      content:
        'Input: branch course/your_login/stage-1-error-result in my fork — my personal copy of the repository on the server.\nGoal: retain the five Step 1 scenarios and add a form reset.\nResult: Step 2 request → Step 1 branch (in GitLab: Merge Request, MR). People review and approve after my work; the model does not approve or request approval.\nOne link to the change: first the Step 1 branch, then the Step 2 request.',
      i18nPre: 'template',
    },
    figure: {
      html: '<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="r2-input-title r2-input-desc" data-narrow="steps"><title id="r2-input-title">Intent → change review</title><desc id="r2-input-desc">Form reset is the next part of the same Intent. Requirements are reviewed in the step 2 version; the task links status and result.</desc><g><rect x="12" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="24" y="48" class="course-figure__title" style="font-size:18px">Intent</text><text x="24" y="78" class="course-figure__small">the purpose of the reset</text></g><path d="M295.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="310.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="322.5" y="48" class="course-figure__title" style="font-size:18px">Step 1</text><text x="322.5" y="78" class="course-figure__small">accepted scenarios</text></g><path d="M594 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="609" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="621" y="48" class="course-figure__title" style="font-size:18px">Step 2</text><text x="621" y="78" class="course-figure__small">reviewed draft</text></g><path d="M892.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="907.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="919.5" y="48" class="course-figure__title" style="font-size:18px">Review</text><text x="919.5" y="78" class="course-figure__small">version approval</text></g></svg><figcaption>Form reset is the next part of the same Intent. Requirements are reviewed in the course step 2 version; the task links status and result.</figcaption></figure>',
    },
    nextUse: { href: '#step-02' },
    why: "Your published course step 1 result and the same Intent form the basis of course step 2. Review the reset on top of your own version so you don't lose scenarios you recorded earlier.",
  },
  {
    title: 'Course step 2 branch from the course step 1 result',
    actions: branchActions,
    why: 'Your own branch — <a href="p2-git.html#step-06">prep “Markdown, Git, GitLab”: section “Create a branch for another boundary”</a>. Here course step 2 starts from your published course step 1 branch, in the same folder.',
    gitNote: 'You do not need a Git command to view the project in GitLab.',
    result:
      'The course step 2 branch was created in VS Code from the published course step 1 result in the same working copy. For a separate late start, this is noted in transfer.md.',
    links: [],
    trouble:
      'If the wrong branch is open in VS Code or Source Control shows changes, stop and check the source using the “Advanced option” block. Do not substitute main, do not discard changes, and do not force push. If the branch already exists, check whether you created it earlier, and continue only in your own training branch.<details class="beginner-extra beginner-extra--secondary"><summary>Standalone start: no course step 1 result</summary><div class="beginner-extra__body"><p>This is a prepared training sample, not your step 1 history. Replace your_login with your own login.</p><ol><li>In GitLab: create a Fork of the training repository <code>ai-pdlc-learning-stage-2</code> from your team\'s group and copy the HTTPS URL.</li><li>In VS Code: invoke <strong>Git: Clone</strong> with your fork\'s URL. Or, from the practice projects folder, in the terminal:<pre><code>git clone https://gitlab.example.invalid/your_login/ai-pdlc-learning-stage-2.git</code></pre>The clone is ready.</li><li>In VS Code: open the clone folder. To go there from the training projects folder, in the terminal:<pre><code>cd ai-pdlc-learning-stage-2</code></pre>The current folder is the clone root.</li><li>In VS Code: find the commit in Source Control Graph <code>1a9e2a6125dc063d8a0a5ab2a33fee29a7c94f07</code>. Choose Checkout (Detached) to open that commit, then Git: Create Branch... and enter <code>course/your_login/stage-1-error-result</code>.<br>In the terminal:<pre><code>git switch -c course/your_login/stage-1-error-result 1a9e2a6125dc063d8a0a5ab2a33fee29a7c94f07</code></pre>A step 1 recovery branch has been created.</li><li>In VS Code: follow the README to restore your personal step 1 result: add the exact rule and the fifth scenario, replace the resolved question, and fill in <code>transfer.md</code>. Read the diff before saving.</li><li>In VS Code: select specification.md and transfer.md via <strong>Stage Changes</strong>. In the terminal:<pre><code>git add specification.md transfer.md</code></pre>Both files are staged for commit.</li><li>In VS Code: open each file in <strong>Staged Changes</strong>. In the terminal:<pre><code>git diff --cached</code></pre>Only the restored result and the separate-start details are visible.</li><li>In VS Code: click <strong>Commit</strong> with an explanation of the recovery. In the terminal:<pre><code>git commit -m &quot;docs: restore the step 1 result&quot;</code></pre>The version is saved; fix the error first.</li><li>In VS Code: click <strong>Publish Branch</strong> or <strong>Push</strong>. In the terminal:<pre><code>git push -u origin course/your_login/stage-1-error-result</code></pre>The step 1 branch is published and tracks origin.</li><li>In VS Code: check the branch and confirm Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>## course/your_login/stage-1-error-result...origin/course/your_login/stage-1-error-result</code> with no file lines and no suffix in square brackets. Then follow the main steps for creating the step 2 branch.</li></ol></div></details>',
    advanced:
      '<p>If you are on a different branch, first check that Source Control is empty. In VS Code, click the branch name and select your published step 1 branch. In the terminal:<pre><code>git switch course/your_login/stage-1-error-result</code></pre>If there is no branch, check the source with the organizer. Then follow the same pairs without creating the branch again:</p><ol>' +
      branchActions.map((action) => '<li>' + action + '</li>').join('') +
      '</ol>',
    example: {
      label: 'Expected state before creating the branch',
      content:
        'Folder: ai-pdlc-learning-stage-1\nCurrent branch: course/your_login/stage-1-error-result\nNew branch: course/your_login/stage-2-reset\nNo changes in Source Control',
      i18nPre: 'template',
    },
    screenshots: [
      {
        src: 'assets/route-r2-vscode-create-branch.png',
        previews: [
          {
            src: 'assets/route-r2-vscode-create-branch-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r2-vscode-create-branch-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 700,
        alt: 'VS Code branch creation palette: the name course/demo/stage-2-reset is entered and the list shows “Create new branch” options. The editor is empty, and specification.md is selected in the Explorer tree.',
        caption:
          'Creating the course step 2 branch in VS Code: the new branch name is typed into the palette above the workspace with the published course step 1 result. The editor is empty and specification.md is selected in the Explorer tree. The frame shows demo names course/demo/…; your branches are named course/your_login/…',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 150" role="img" aria-labelledby="r2-branch-t r2-branch-d" data-narrow="steps"><title id="r2-branch-t">Published step 1 branch → personal step 2 branch</title><desc id="r2-branch-d">With a clean change list, the learner creates the step 2 branch from their published step 1 branch in the same repository, keeping the previous result.</desc><defs><marker id="r2-branch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">Input · step 1</text><text class="course-figure__small" x="36" y="82">stage-1-error-result</text><text class="course-figure__small" x="36" y="106">Five scenarios and the error rule</text></g><g><rect x="430" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="450" y="52">The same folder in VS Code</text><text class="course-figure__small" x="450" y="82">Source Control: no changes</text><text class="course-figure__small" x="450" y="106">Create a branch from step 1</text></g><g><rect x="844" y="20" width="340" height="110" rx="12" fill="#e3f0ea" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="864" y="52">Your own step 2 branch</text><text class="course-figure__small" x="864" y="82">stage-2-reset</text><text class="course-figure__small" x="864" y="106">Edit specification.md</text></g><path d="M356 75H430" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-branch-arrow)"/><path d="M770 75H844" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-branch-arrow)"/></svg></div><figcaption>Full branch names are below. On a standalone start, the origin of the result is recorded in transfer.md, as described in the help.</figcaption></figure>',
    },
    nextUse: { href: '#step-03' },
  },
];
