import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

const traceActions = [
  "For each action, choose UI or terminal, and don't repeat the action the other way. In VS Code: create the folder <code>docs/course</code>, if it does not exist.<br>In the terminal:<pre><code>mkdir -p docs/course</code></pre>The folder exists; its previous contents are preserved.",
  'In VS Code: create <code>docs/course/requirements-traceability.md</code> or open the existing file without overwriting it.<br>In the terminal:<pre><code>touch docs/course/requirements-traceability.md</code></pre>The new file is empty; the existing text is preserved. Fill it in according to your entry mode in the editor.',
];
const validation =
  '<pre><code>openspec validate add-reset-and-years-term --strict</code></pre>Expected <code>Change &#39;add-reset-and-years-term&#39; is valid</code>. If the check fails, fix the errors and run the command again.';
const validateAction =
  'Run a strict format check in the integrated terminal. In the terminal:' + validation;
const inspectActions = [
  'In VS Code: check the Source Control list, including the new OpenSpec files and the traceability table.<br>In the terminal:<pre><code>git status --short</code></pre>New files appear as <code>??</code>; open each one in the editor and read it.',
  'In VS Code: read the diff of modified tracked files in Source Control.<br>In the terminal:<pre><code>git diff</code></pre>Only uncommitted changes to tracked files are visible, not the contents of new files. Check the links and the full file set against the Source Control list.',
];
const removeAction =
  'Route A only, and only after the table is confirmed 8/8. In VS Code: delete <code>specification.md</code> in the Explorer and select its deletion via Stage Changes.<br>In the terminal:<pre><code>git rm specification.md</code></pre>The deletion is prepared for Commit; the original version remains in the accepted step 2 branch and in Git history.';

const transferChecks = [
  validateAction,
  ...inspectActions,
  removeAction,
  'After deleting the file, repeat the check before committing. In the terminal:' + validation,
];

export const steps: LearnerStep[] = [
  {
    title: 'Verify the migration and delete specification.md',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB: `<h4>Option B: course sample</h4><p>Choose UI or terminal for each action.</p><ol>${traceActions.map((action) => `<li>${action}</li>`).join('')}<li>In VS Code: in the table, map the requirements and scenarios confirmed in main to their evidence. Map only the future form reset, the term in years and the incomplete implementation tasks to the active change. Do not create 8/8 transfer rows. The table reflects the actual sample.</li><li>In VS Code: update README with a link to openspec/changes/add-reset-and-years-term. The link points to the active change.</li><li>${validateAction}</li>${inspectActions.map((action) => `<li>${action}</li>`).join('')}</ol><p>Do not delete specification.md: the sample has no such working source. Go to the diff of the selected edits.</p>`,
    actions: [
      ...traceActions,
      `Fill in the 8/8 table in <code>docs/course/requirements-traceability.md</code>: each course step 2 scenario → requirement/scenario of the active change → incomplete task → future check. Record the repository, the course step 2 merge request and the accepted branch. Example table header: <code>| Сценарий шага 2 | Требование и сценарий изменения | Задача tasks.md | Будущая проверка |</code>. Save the completed table in the editor.`,
      'Update <code>README.md</code>: replace the link to specification.md with a link to openspec/changes/add-reset-and-years-term — README is read by both people and the course check: it shows where the requirements currently live. Keep the other rules. If there is <code>ai/request.md</code>, replace the link to the old file with a link to the current change and keep the same restriction; do not create the missing file. The updated links are visible in the editor.',
      ...transferChecks,
    ],
    why: 'The migration table links each scenario to a new requirement, task and future check.',
    gitNote: "You don't need a Git command to edit the table and links in the editor.",
    result: `The spec.md of the active OpenSpec change is the only editable requirements specification. All links and rules point to the active change, and its contents are mapped to the original scenarios in the traceability table.`,
    links: [],
    trouble:
      'If at least one scenario is unmapped, a link still points to the old spec, or the format check fails, do not delete the file. If you have already deleted it, restore it from the accepted course step 2 branch and complete the reconciliation.',
    advanced: `<p>Open a terminal at the root of the same copy on branch <code>course/your_login/stage-3-reset-years</code>. This is an alternative; do not repeat what you have already done in the UI. Filling in the table and updating the links stay in the editor.</p><ol>${[...traceActions, ...transferChecks].map((action) => `<li>${action}</li>`).join('')}<li>In VS Code: check the whitespace in the Source Control file diff.<br>In the terminal:<pre><code>git diff --check</code></pre>Empty output means no issues. New files and the staged deletion are checked separately in the next step before Commit.</li></ol>`,
    example: {
      label: 'Route A · how Git shows a staged deletion',
      content: 'D  specification.md',
    },
    screenshots: [
      {
        src: 'assets/route-r3-vscode-traceability.png',
        previews: [
          {
            src: 'assets/route-r3-vscode-traceability-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r3-vscode-traceability-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'The VS Code editor has docs/course/requirements-traceability.md open, showing the traceability table for the eight scenarios from course step 2. In Source Control, the deletion of specification.md is staged, and the other OpenSpec files have not been selected yet.',
        caption:
          'Mapping before deletion: requirements-traceability.md links the eight course step 2 scenarios to the active change. The structure check passed; the deletion of specification.md is already selected for saving.',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 202" role="img" aria-labelledby="r3-transfer-t r3-transfer-d" data-narrow="steps"><title id="r3-transfer-t">Deleting the source after the migration check</title><desc id="r3-transfer-d">The analyst maps the eight scenarios, checks the format and links, and only then deletes specification.md. The step 2 history keeps the original.</desc><defs><marker id="r3-transfer-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Map 8/8</text><text class="course-figure__small" x="44" y="86">docs/course/</text><text class="course-figure__small" x="44" y="110">requirements-traceability.md</text><text class="course-figure__small" x="44" y="134">Scenario → requirement → task</text><text data-continues class="course-figure__small" x="44" y="158">→ a future check.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-transfer-arrow)"/><g><rect x="432" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Check the specification</text><text class="course-figure__small" x="452" y="86">OpenSpec checks the document format</text><text class="course-figure__small" x="452" y="110">Human — meaning of the migration</text><text class="course-figure__small" x="452" y="134">README and AGENTS → step 3</text><text class="course-figure__small" x="452" y="158">ai/request.md — only if it existed.</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-transfer-arrow)"/><g><rect x="840" y="24" width="336" height="158" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">Delete the source</text><text class="course-figure__small" x="860" y="86">Only after the 8/8 reconciliation.</text><text class="course-figure__small" x="860" y="110">specification.md — deletion.</text><text class="course-figure__small" x="860" y="134">The step 2 version stays in Git history.</text><text class="course-figure__small" x="860" y="158">The deletion is selected for saving.</text></g></svg></div><figcaption>The source is deleted only after the links table is confirmed; the version remains in Git history.</figcaption></figure>',
    },
    nextUse: { href: '#step-07' },
  },
];
