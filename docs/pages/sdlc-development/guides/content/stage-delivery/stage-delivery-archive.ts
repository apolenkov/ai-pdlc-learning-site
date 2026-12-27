import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { archiveFigureHtml } from './stage-delivery-archive-figure.ts';

const archiveDetails = [
  'Developer — after the code and verified tasks are merged, check that the requirements folder is clean.<br>In VS Code: Source Control shows no changes. In the terminal:<pre><code>git status --short</code></pre>Empty output means you can switch branches; otherwise, save your work and stop.',
  "Developer — switch to the requirements fork's main.<br>In VS Code: select the branch <code>main</code>. In the terminal:<pre><code>git switch main</code></pre>You will see that main is selected.",
  "Developer — pull your fork's main.<br>In VS Code: select Pull from <code>origin/main</code>. In the terminal:<pre><code>git pull --ff-only origin main</code></pre>If the branches have diverged, stop; do not discard other people's work.",
  'Developer — create a separate personal archive branch.<br>In VS Code: select Create new branch. In the terminal:<pre><code>git switch -c course/&lt;LOGIN&gt;/archive-limit-credit-amount</code></pre>The branch is created from the current main of the requirements fork.',
  'Developer — in the terminal, from the requirements root, archive the first change only if it is in the confirmed list:<pre><code>npm exec openspec -- archive add-reset-and-years-term --yes</code></pre>You will see the archive result; if there is an error, stop.',
  'Developer — in the terminal, archive the next confirmed change after its dependency:<pre><code>npm exec openspec -- archive add-payment-summary --yes</code></pre>You will see the archive result; if there is an error, stop.',
  'Developer — in the terminal, archive the accepted limit change after its implemented dependencies:<pre><code>npm exec openspec -- archive limit-credit-amount --yes</code></pre>You will see the archive result; if there is an error, stop.',
  "Developer — in the terminal, verify the archive result:<pre><code>npm exec openspec -- validate --all --strict --no-interactive</code></pre>The check must pass; if it fails, review the output before committing. The delta spec of a new capability needs a real <code>## Purpose</code>: without it the archive writes a placeholder Purpose into the main spec and this check fails. Write the real Purpose in the change's delta spec before the archive; the delta Purpose is used only while the main spec has none. Once the placeholder is already written, the archive ignores the delta Purpose, so correct only the Purpose section of the main spec.",
  'Developer — check the full list, including new files.<br>In VS Code: check the list in Source Control. In the terminal:<pre><code>git status --short --untracked-files=all</code></pre>Expect changes only in <code>openspec/specs/</code> and <code>openspec/changes/</code>: updated specs, removed active Changes, and new archive files. A regular <code>git diff</code> does not show new untracked files; if unrelated paths appear, stop.',
  'Developer — stage only the verified requirements paths.<br>In VS Code: select Stage Changes only for the expected files in <code>openspec/specs/</code> and <code>openspec/changes/</code>. In the terminal:<pre><code>git add -- openspec/specs openspec/changes</code></pre>New archive and specification files are now also in the index; if there are mixed edits within these paths, sort them out with the organizer first.',
  'Developer — review the full staged change.<br>In VS Code: open the diff of each file in Staged Changes. In the terminal:<pre><code>git diff --cached -- openspec/specs openspec/changes</code></pre>You will see the contents of new files and deletions, not just changes to already tracked files. Check the main spec against the accepted contract.',
  'Developer — after approval, save the verified staged diff as a separate commit; do not include unrelated edits.<br>In VS Code: enter a message and click Commit for Staged Changes. In the terminal:<pre><code>git commit -m &quot;docs: archive implemented credit amount limits&quot;</code></pre>You will see the new archive commit; if the hooks found an error, fix it before pushing.',
  'Developer — push the archive branch.<br>In VS Code: select Push to <code>origin</code> of the requirements fork. In the terminal:<pre><code>git push -u origin course/&lt;LOGIN&gt;/archive-limit-credit-amount</code></pre>You will see the pushed branch.',
  "Developer — after the MR, the analyst's check and the Merge, check before switching that the requirements folder is clean.<br>In VS Code: Source Control is empty. In the terminal:<pre><code>git status --short</code></pre>Only empty output allows switching; otherwise, save your work and stop.",
  'Developer — switch from the archive branch back to main.<br>In VS Code: select main. In the terminal:<pre><code>git switch main</code></pre>HEAD is now on main, not on the archive branch.',
  'Developer — pull the archive merge result from the requirements fork.<br>In VS Code: run Pull from <code>origin/main</code>. In the terminal:<pre><code>git pull --ff-only origin main</code></pre>Expect fast-forward or Already up to date; if they have diverged, stop.',
  "Developer — compare the updated main with the requirements fork's remote main.<br>In GitLab: open the latest commit on main of the requirements fork. In the terminal:<pre><code>git rev-parse main refs/remotes/origin/main</code></pre>Two identical 40-character lines match the SHA in GitLab. Only now are the local and remote main confirmed.",
];

export const archiveStep: LearnerStep = {
  title: 'Archive and main spec',
  why: 'Archiving runs after the code and verified tasks are merged. It carries the accepted requirement changes into the main spec and keeps the change history.',
  actionHeadings: {
    1: 'Prepare the branch',
    2: 'Archive the changes',
    4: 'Verify and push the archive',
    6: 'Accept the archive and update main',
  },
  actions: [
    'Developer — after the code and verified tasks are merged, leave the code folder on the personal stage-4-code-base branch. For the archive, start with a clean requirements folder: switch to main of the requirements fork, pull main, and create a separate personal archive branch.',
    'Developer — check the actual Changes list and dependencies in <code>design.md</code>. Archive only existing changes that are implemented and verified, starting with their dependencies. For the full route, the order is: <code>add-reset-and-years-term</code>, <code>add-payment-summary</code>, <code>limit-credit-amount</code>. For the short route, use the actual list; do not create missing Changes. If the required baseline requirements are in neither the main spec nor the implemented dependencies, stop and contact the organizer. The flag <code>--skip-specs</code> do not use: the main spec must be updated.',
    'Developer — archive the confirmed changes in dependency order and check the archive result. If there is an error, stop and examine the output before saving.',
    'Developer — check the full list, including new files: changes are expected only in <code>openspec/specs/</code> and <code>openspec/changes/</code>. Prepare only these paths, review the staged diff, save the verified archive as a separate commit, and push the archive branch; do not include unrelated edits, and fix hook errors before pushing.',
    'Developer — create the archive request.<br>In GitLab: create an MR <code>course/&lt;LOGIN&gt;/archive-limit-credit-amount → main</code> of the requirements fork.<br>In the terminal: no Git command is needed to create the MR.',
    'Analyst — before merging the archive, verify: <code>openspec/specs/credit-calculator/spec.md</code> matched the accepted final contract, the change folder in <code>openspec/changes/archive/</code>.',
    'Developer — after the analyst confirms, merge the archive request.<br>In GitLab: click Merge in the archive MR into main of the requirements fork.<br>In the terminal: no Git command is needed to accept the MR. The local main is not updated yet; HEAD stays on the archive branch.',
    'Developer — after Merge, return to main, pull it from origin/main, and compare it with the remote main of the requirements fork: two identical 40-character lines must match the SHA in GitLab. Only then are the local and remote main confirmed.',
    'Together — updating <code>services.lock.yaml</code>, the pinned service version, is a separate organizer action outside the workshop.',
  ],
  result:
    'The archive is merged into main of the requirements fork; the main spec is updated with OpenSpec, and the change history is preserved.',
  trouble:
    'If the archive did not update the main specification or the dependency order is broken, the developer stops and examines the output. Do not fix the main specification by hand: only a placeholder Purpose is replaced there directly, in its own Purpose section; the analyst rechecks the contract.',
  links: [],
  advanced: `<ol>${archiveDetails.map((action) => `<li>${action}</li>`).join('')}</ol>`,
  figure: { html: archiveFigureHtml },
  example: {
    label: 'Learning example · archive result (dates and events are fictional)',
    i18nPre: 'template',
    content:
      'Learning example: the names, dates, and events are fictional.\nMain specification updated:\n  openspec/specs/demo-component/spec.md\nChange moved to the archive:\n  openspec/changes/archive/2026-01-15-demo-change/\nCheck: npm exec openspec -- validate --all --strict --no-interactive — successful.\ngit status --short --untracked-files=all — only openspec/specs/ and openspec/changes/.',
  },
  nextUse: { href: 't1-testing.html', label: 'Testing and evidence' },
};
