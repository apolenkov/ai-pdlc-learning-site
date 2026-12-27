import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { mergeFigureHtml } from './stage-delivery-step-merge-figure.ts';

const mergeDetails = [
  'Together — use this order to save:<ol><li>Once saving is approved, review the diff and create separate commits: code and tests in the code repository, task completion statuses in the requirements repository. Record the full SHA of each commit and check <code>git status --short</code> in both folders. Do not add unrelated changes.</li><li>If pushing is agreed, push to the permitted personal branches and compare the local and remote SHA values for both repositories. A commit only on your disk does not protect the work if the folder is deleted.</li><li>Delete training and service folders only with separate permission, after verifying that all changes are preserved outside the folders being deleted. A clean status is not enough: also check unpublished commits, untracked files and any needed ignored files. A linked Git worktree (an extra working folder) is removed with <code>git worktree remove</code> without force; first find out how it relates to the main repository. Leave a working set with unsaved code or tasks in place.</li></ol>',
  'Developer — push the committed code branch to your fork.<br>In VS Code: in the code folder, choose to push the branch to remote <code>fork</code>. In the terminal:<pre><code>git push -u fork course/&lt;LOGIN&gt;/stage-4-limit-credit-amount</code></pre>You will see the pushed branch; <code>origin</code> upstream stays the same.',
  'Developer — push the verified task statuses in the accepted personal branch of the requirements fork.<br>In VS Code: in the requirements folder, select Push to <code>origin</code>. In the terminal:<pre><code>git push -u origin course/&lt;LOGIN&gt;/stage-4-amount-limits</code></pre>You will see the pushed branch. The entire requirements branch includes the accepted change; the task is marked as done in <code>tasks.md</code> only after verification.',
  'Developer — after the Merge, check that the code working copy is clean.<br>In VS Code: in the code folder, Source Control is empty. In the terminal:<pre><code>git status --short</code></pre>If the output is not empty, save your work and stop; only empty output allows switching.',
  'Developer — switch the code working copy to main.<br>In VS Code: select main. In the terminal:<pre><code>git switch main</code></pre>You will see main selected; for now it may lag behind the fork.',
  'Developer — update main from the code fork specifically, not from upstream origin.<br>In VS Code: run Pull from <code>fork/main</code>. In the terminal:<pre><code>git pull --ff-only fork main</code></pre>Expect fast-forward or Already up to date; if they have diverged, stop and do not reset.',
  'Developer — reinstall dependencies in the code folder after the update.<br>In the terminal:<pre><code>npm ci</code></pre>Expect the install to finish without errors; only after it run <code>npm run check</code>.',
  'Developer — compare the named code versions.<br>In GitLab: in the fork, open the latest commit on main. In the terminal:<pre><code>git rev-parse main refs/remotes/fork/main</code></pre>Expect two identical 40-character lines that match the SHA in GitLab; HEAD is now on main.',
  "Developer — check that the requirements working copy is clean.<br>In VS Code: in the requirements folder, Source Control is empty. In the terminal:<pre><code>git status --short</code></pre>Only empty output allows switching; do not discard other people's changes or uncommitted changes.",
  "Developer — switch the requirements working copy to main.<br>In VS Code: select main. In the terminal:<pre><code>git switch main</code></pre>You will see the requirements fork's main selected.",
  'Developer — update main from the requirements fork.<br>In VS Code: run Pull from <code>origin/main</code>. In the terminal:<pre><code>git pull --ff-only origin main</code></pre>Expect fast-forward or Already up to date; if they have diverged, stop.',
  'Developer — compare the named requirements versions.<br>In GitLab: in the requirements fork, open the latest commit on main. In the terminal:<pre><code>git rev-parse main refs/remotes/origin/main</code></pre>Expect two identical 40-character lines that match the SHA in GitLab; HEAD is now on main.',
];

export const steps: LearnerStep[] = [
  {
    title: 'Commit and merge',
    why: 'Code and requirements are two separate repositories. First save the evidence and both results, then merge the personal branches into main of your forks.',
    actions: [
      'Together — save the two results as separate commits: code and tests in the code repository, task completion statuses in the requirements repository. Record the full SHA of each commit, check a clean status in both folders, do not add unrelated edits, and push the branches to the allowed personal forks. Compare local and remote SHA values in both repositories: a commit only on your disk does not protect the result from folder deletion.',
      'Developer — create two MRs.<br>In GitLab: in the code fork, create a request <code>course/&lt;LOGIN&gt;/stage-4-limit-credit-amount → main</code>, in the requirements fork — <code>course/&lt;LOGIN&gt;/stage-4-amount-limits → main</code>. In course step 5, the request went to <code>IMPORT_BASE_BRANCH</code> for accepting the analysis; now the result is merged into <code>main</code> of your fork.<br>The MRs are created. Check the Pipelines tab of your request: if CI does not run in the fork, the check is local.<br>In the terminal: no Git command is needed to create the MR.<br>No organizer: in the requirements fork use <code>IMPORT_BASE_BRANCH</code>, not main, here and in step 7.',
      "Together — merge both MRs only after the developer's review and the analyst's confirmation.<br>In GitLab, check that the tech lead can merge changes in both forks. If not, stop and contact the workshop organizer. After the checks, the tech lead clicks Merge in both MRs. The shared <code>main</code> upstream does not change; this is main of your fork. If Merge requests are disabled, the fork owner enables them: Settings → General → Visibility, project features, permissions → Merge requests.<br>In the terminal: no Git command is needed to accept the MR.",
      'Developer — after Merge, check that the code working copy is clean, switch to main, and update it from the code fork, not from upstream origin. Compare the named versions: two identical 40-character lines must match the SHA of the latest main commit in GitLab.',
      'Developer — repeat the update for the requirements: a clean working copy, switching to main, pull from origin/main of the requirements fork, and comparison of two identical 40-character lines with the SHA in GitLab.',
    ],
    result:
      'Both MRs are merged into the main branches of your forks; the full SHA values and actual checks are saved, and local and remote SHA values match.',
    trouble:
      'If Merge requests are unavailable or the SHA values differ, the developer fixes their fork settings or push. Do not delete the folders until the saved work is confirmed.',
    links: [],
    advanced: `<ol>${mergeDetails.map((action) => `<li>${action}</li>`).join('')}</ol>`,
    figure: { html: mergeFigureHtml },
    example: {
      label: 'Learning example · version check (SHA and events are fictional)',
      i18nPre: 'template',
      content:
        'Learning example: the SHA values, branches, and events are fictional.\nCode, code fork:\ngit rev-parse main refs/remotes/fork/main\n4d2c1b0a9f8e7d6c5b4a39281706f5e4d3c2b1a0\n4d2c1b0a9f8e7d6c5b4a39281706f5e4d3c2b1a0\nRequirements, origin of the fork:\ngit rev-parse main refs/remotes/origin/main\n7b3e2f1c0d9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c\n7b3e2f1c0d9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c\nThe pairs matched the latest main commit in GitLab — main is updated.',
    },
    nextUse: { href: '#step-07' },
  },
];
