import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { steps as branchSteps } from './stage-0a-local-branches.ts';
import { steps as commitSteps } from './stage-0a-local-commits.ts';

export const steps: LearnerStep[] = [
  ...commitSteps,
  {
    anchor: 'step-05',
    legacyAnchor: 'git-ignore',
    title: 'Keep secrets and the draft out of Git',
    why: 'Keep passwords, tokens, and unneeded files out of the history.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="Diagram; in a narrow window, horizontal scrolling is available"><svg viewBox="0 0 1200 212" role="img" aria-labelledby="course0a-ignore-t course0a-ignore-d" data-narrow="steps"><title id="course0a-ignore-t">The draft and the ignore rule</title><desc id="course0a-ignore-d">.gitignore contains the name of the new draft; the draft itself stays only on your computer.</desc><defs><marker id="course0a-ignore-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24.0" y="24" width="500.0" height="164" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text x="42.0" y="60" class="course-figure__title">On your computer</text><text x="42.0" y="96" class="course-figure__small">intent.md</text><text x="42.0" y="124" class="course-figure__small">draft.txt</text><text x="42.0" y="152" class="course-figure__small">.gitignore</text></g><path d="M524.0 104h152" stroke="#216650" stroke-width="2.5" marker-end="url(#course0a-ignore-arrow)"/><text x="600.0" y="90" text-anchor="middle" class="course-figure__small course-figure__arrow-label">Commit the rules</text><g><rect x="676.0" y="24" width="500.0" height="164" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text x="694.0" y="60" class="course-figure__title">In the Git history</text><text x="694.0" y="96" class="course-figure__small">intent.md</text><text x="694.0" y="124" class="course-figure__small">.gitignore — the rule</text><text x="694.0" y="152" class="course-figure__small">draft.txt is not added</text></g></svg></div><figcaption>.gitignore contains the name of the new draft; the draft itself stays only on your computer.</figcaption></figure>',
    },
    actions: [
      "In VS Code: create in the folder <code>with-git</code> file <code>.env</code> with the line <code>TOKEN=example</code> and the file <code>draft.txt</code> with any note. Use only a fictional value. The folders <code>node_modules/</code> isn't here yet; we'll add a rule for it in advance.<br>In the terminal: the new files show up as untracked:<pre><code>git status --short</code></pre>",
      'In VS Code: create <code>.gitignore</code> and write three lines: <code>.env</code>, <code>node_modules/</code> and <code>draft.txt</code>. If the file already exists, add the missing lines and keep the existing rules. Save the file.<br>In the terminal: check the contents:<pre><code>cat .gitignore</code></pre>',
      "In VS Code: make sure .env and draft.txt are gone from Changes and .gitignore appears as a new file. To demonstrate adding everything, select <strong>Stage All Changes</strong> (prepare all changes).<br>In the terminal:<pre><code>git add .</code></pre>Excluded files aren't staged even when you add everything.",
      'In VS Code: check that in <strong>Staged Changes</strong> only .gitignore.<br>In the terminal:<pre><code>git status --short</code></pre>One line <code>A  .gitignore</code>.',
      'In VS Code: compare the file list in Explorer with the Git list. In the terminal:<pre><code>git ls-files</code></pre>Only .gitignore and intent.md; no .env or draft, and the contents of node_modules/ are excluded too.',
      'In VS Code: click <strong>Commit</strong> with the message “Keep the draft and secrets out of Git” (Keep the draft and secrets out of Git).<br>In the terminal:<pre><code>git commit -m &quot;Keep the draft and secrets out of Git&quot;</code></pre>The third commit contains the rules, not secrets or the draft.',
      'In VS Code: compare the history folder <code>.git</code> and the rules file <code>.gitignore</code>. In <code>.gitignore</code> list path patterns, for example <code>.env</code> and <code>*.key</code>. The rules apply to files that Git does not track yet. Do not put the passwords or tokens themselves in this file.',
    ],
    gitNote: "You don't need a Git command to read .gitignore rules.",
    result:
      'Git has recorded the exclusion rule; .env, the contents of node_modules/ and the draft stay only on your computer.',
    trouble:
      "If .env still appears in Source Control, it may have been tracked earlier, and the rule won't remove it. Contact the organizer: removing a secret from history is a separate task. If draft.txt still appears in Source Control as new, check its name in .gitignore: it must match the file name exactly, with no extra spaces. If draft.txt was already selected via <code>git add</code>, the rule will not remove it: ask the organizer how to remove the file from the staged changes.",
    advanced: null,
    links: [
      [
        '.gitignore templates for technology stacks and IDE configurations',
        'https://github.com/github/gitignore',
      ],
    ],
    nextUse: { href: '#step-06' },
  },
  ...branchSteps,
];
