import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Preparation',
    why: 'The skill has already prepared the code folder at the pinned service version. First check the two working copies and the pointer; a new fork is needed to push the results.',
    actions: [
      'Developer — In GitLab: fork the code repository provided by the organizer (<a href="https://github.com/apolenkov/ai-pdlc-learning-site/tree/69a6f7ac94cfc84ed04eac8072e5bf4cff2fc8e2">training example on GitHub</a>), and copy its URL into <code>&lt;FORK_CODE_URL&gt;</code>; <code>origin</code> do not reassign. The prepared code folder (checkout) is described in <a href="https://github.com/apolenkov/ai-pdlc-learning-site/blob/69a6f7ac94cfc84ed04eac8072e5bf4cff2fc8e2/docs/developer-handoff.md#2-используйте-подготовленный-checkout-и-создайте-личную-ветку">of the developer instructions, in the step “Use the prepared checkout and create a personal branch”</a>.<br>In the terminal: there is no Git command to create a fork.',
      "Developer — use the prepared code working copy next to it. The pointer is already configured: in <code>openspec/</code> is stored only <code>config.yaml</code>, local <code>specs/</code> and <code>changes/</code> is absent. You do not need to move or delete old requirements for the new set. Do not replace other people's changes.",
      'Developer — verify the version of the requirements working copy: HEAD must match the accepted <code>PLANNING_SHA</code>.<br>In VS Code: open the accepted requirements folder. In the terminal:<pre><code>git rev-parse HEAD</code></pre>Output — a 40-character SHA; if it does not match, stop.',
      'Developer — check that the requirements folder has no uncommitted edits.<br>In VS Code: make sure Source Control shows no changes. In the terminal:<pre><code>git status --short</code></pre>Empty output means you can continue.',
      'Developer — verify the version of the prepared code folder: HEAD must match <code>SERVICE_SHA</code>.<br>In VS Code: open the code folder. In the terminal:<pre><code>git rev-parse HEAD</code></pre>Output — a 40-character SHA; if it does not match, stop.',
      'Developer — check that the code folder has no uncommitted edits.<br>In VS Code: make sure Source Control shows no changes. In the terminal:<pre><code>git status --short</code></pre>Empty output means you can continue.',
      'Developer — add your fork as a second remote; <code>origin</code> stays as it is: it points to the original repository (upstream).<br>In VS Code: open the code folder. In the terminal:<pre><code>git remote add fork &quot;&lt;FORK_CODE_URL&gt;&quot;</code></pre>',
      'Developer — create a personal branch from the verified code version.<br>In VS Code: in the status bar, select <strong>Create new branch</strong>. In the terminal:<pre><code>git switch -c course/&lt;LOGIN&gt;/stage-4-limit-credit-amount</code></pre>',
      'Developer — before editing, publish the personal target branch from SERVICE_SHA. The code fork may already have newer code on main. Replace &lt;LOGIN&gt; with your login.<br>In the terminal:<pre><code>git push fork HEAD:refs/heads/course/&lt;LOGIN&gt;/stage-4-code-base</code></pre>',
      "Developer — use the project CLI, as in step 5: the prepared kit's dependencies are already installed, <code>npm exec</code> runs its OpenSpec. If npm offers to download a package, stop and check the installation with the organizer. In the terminal, from the root of the code folder, check the pointer and the list of changes:<pre><code>npm exec openspec -- list --json</code></pre>The JSON should contain <code>root.source: declared</code>, the path to your requirements folder, and its actual Changes. If a different root is selected, stop. This check does not run Apply and does not prove the implementation.",
      'Developer — in the terminal, from the same folder, validate the accepted workshop change:<pre><code>npm exec openspec -- status --change limit-credit-amount --json</code></pre>You will see the status <code>limit-credit-amount</code>. If the change is missing, stop and check the issued kit with the organizer; do not create a missing Change just for the check.',
      'Together — confirm five conditions before coding:<ul><li>The requirements HEAD equals the accepted <code>PLANNING_SHA</code>; the requirements and tasks review applies to it.</li><li>The personal code branch is created from the exact <code>SERVICE_SHA</code>; the baseline and runtime-test review applies to it.</li><li>The owner has explicitly approved Apply for the specific <code>CHANGE</code> and stated the scope.</li><li>The session is explicitly allowed both roots and has read both <code>AGENTS.md</code>.</li><li>Both working copies are clean, <code>.workspace</code> read-only.</li></ul>Until all conditions are met, only reading and checks are allowed.',
    ],
    result:
      'Personal branch <code>course/&lt;LOGIN&gt;/stage-4-limit-credit-amount</code> created from SERVICE_SHA. Keep origin unchanged and verify the Store. The fork has the same starting commit on <code>course/&lt;LOGIN&gt;/stage-4-code-base</code>.',
    trouble:
      'If the SHA, root or origin does not match, the developer stops. Do not register another Store and do not discard existing work.',
    links: [],
    advanced: null,
    examples: [
      {
        label: 'Ready pointer · openspec/config.yaml in the code folder',
        content: 'store: sdd-credit-calculator-product-meta',
      },
    ],
    nextUse: { href: '#step-03' },
  },
];
