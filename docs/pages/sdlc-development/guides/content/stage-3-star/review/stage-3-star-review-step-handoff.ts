import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';
import { actions } from './stage-3-star-review-step-handoff-actions.ts';
import { advanced } from './stage-3-star-review-step-handoff-advanced.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Save the request and hand over the store in one message',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 152" role="img" aria-labelledby="r4save-t r4save-d" data-narrow="steps" ><title id="r4save-t">Checks, merge request and human approval</title><desc id="r4save-d">The finished branch passes three checks, a merge request to the issued base is opened, and approval is collected per the acceptance rule. After the change is accepted, the handoff is a single message with five fields.</desc><defs><marker id="r4save-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"/></marker><marker id="r4save-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker><marker id="r4save-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"/></marker><marker id="r4save-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"/></marker></defs><g><rect x="24" y="32" width="300" height="100" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="64" >Branch ready</text><text class="course-figure__small" x="44" y="90" >Change and links table</text><text data-continues class="course-figure__small" x="44" y="112" >ready for the request</text></g><path d="M324 82H400" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4save-arrow-green)"/><text class="course-figure__small" x="362" y="64" text-anchor="middle">checks</text><g><rect x="400" y="32" width="360" height="100" rx="12" fill="#fff6e3" stroke="#a86716" stroke-width="1.5"/><text class="course-figure__title" x="420" y="64" >Three checks passed</text><text class="course-figure__small" x="420" y="90" >strict validation of the change,</text><text data-continues class="course-figure__small" x="420" y="112" >project and diff check</text></g><path d="M760 82H836" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4save-arrow-green)"/><text class="course-figure__small" x="798" y="64" text-anchor="middle">request</text><g><rect x="836" y="32" width="340" height="100" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="856" y="64" >Merge request into assigned base</text><text class="course-figure__small" x="856" y="90" >human approval,</text><text data-continues class="course-figure__small" x="856" y="112" >not the shared main branch</text></g></svg></div><figcaption>Training diagram: checks → request to the assigned base → approval under the acceptance rule → accepted change.</figcaption></figure>',
    },
    actions,
    why: 'Code is edited only in a separate copy of the service after a new permission; the folder <code>.workspace</code> remains read-only.',
    links: [
      [
        'Architecture and a separate implementation route',
        'https://github.com/apolenkov/ai-pdlc-learning-site/blob/587bd5d20f517ca6083f9affc6acf33893796d25/docs/architecture/openspec-store-workset.md',
      ],
    ],
    gitNote: 'No Git command is needed for the Jira message.',
    result:
      'The merge request uses the assigned base; in the tabs <strong>Commits</strong> (Commits) and <strong>Changes</strong> (Changes) shows the current version. After approval under the acceptance rule and acceptance of the request, the change is accepted. The developer has the setup report and one message with five fields; no implementation has been done.',
    trouble:
      'If the staged content contains snapshots, code or secrets, the merge request base does not match the assigned IMPORT_BASE_BRANCH, or the version numbers differ, stop and fix the handoff manually, without a force push. Do not archive changes, and do not present unfinished tasks, a model review or stub tests as implementation and approval.<details class="beginner-extra beginner-extra--secondary"><summary>Exact check commands · if needed</summary><div class="beginner-extra__body"><ol><li>Check the OpenSpec change. In the terminal:<pre><code>npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta</code></pre>If the format is correct, you will see two lines: <code>Using OpenSpec root: sdd-credit-calculator-product-meta (…)</code> and <code>Change &#39;limit-credit-amount&#39; is valid</code>.</li><li>Run the project check. In the terminal:<pre><code>npm run check</code></pre>You will see a successful check result.</li><li>Check your edits for format errors. In the terminal:<pre><code>git diff --check</code></pre>You will see empty output if there are no findings.</li></ol><p>Run the commands step by step and keep the real exit codes; do not hide an error with a filtering command.</p></div></details>',
    advanced,
    screenshots: [
      {
        src: 'assets/route-r4-vscode-staged-diff.jpg',
        previews: [
          {
            src: 'assets/route-r4-vscode-staged-diff-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r4-vscode-staged-diff-1152.webp',
            width: 1152,
          },
        ],
        width: 1152,
        height: 768,
        alt: 'The Source Control panel in VS Code: the Staged Changes section contains one file, spec.md; the diff is open on the right, showing two refined scenario headings for the credit amount limit; the status bar shows Not Committed Yet.',
        caption:
          'In the Source Control panel, open a file from Staged Changes and read the diff before committing. In the training screenshot from a temporary working copy, a single spec.md is prepared; you should also have a requirements traceability table. The screenshot does not confirm a commit, push, merge request, or approval.',
      },
    ],
    example: {
      label: 'Message to the model before saving the version',
      i18nPre: 'prompt',
      content:
        'In the current requirements root, check limit-credit-amount: strict OpenSpec validation with explicit Store id sdd-credit-calculator-product-meta, project checks, and a clean diff. Show the command, exit code, and result of each check separately. If anything fails, stop; do not commit, send, change code, or run Apply.',
    },
    examples: [
      {
        label: 'Merge request fields',
        i18nPre: 'template',
        content:
          'source: course/<LOGIN>/stage-4-amount-limits\nbase: <IMPORT_BASE_BRANCH>\nmerge into shared main: no\nTransfer to code (Apply): not performed',
      },
    ],
    nextUse: { href: 's4a-new.html', label: 'Step 6a “Starting requirements for a new product”' },
  },
];
