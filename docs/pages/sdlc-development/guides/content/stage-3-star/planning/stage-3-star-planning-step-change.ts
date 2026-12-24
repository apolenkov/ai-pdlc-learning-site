import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Create the amount limit change',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 152" role="img" aria-labelledby="r4propose-t r4propose-d" data-narrow="steps" ><title id="r4propose-t">The new change depends on all active ones</title><desc id="r4propose-d">Based on the confirmed outcome, the limit-credit-amount change is created with a proposal, refined requirements, a model-drafted design for the architect to review, and tasks; the traceability table is updated, and the source files stay unchanged.</desc><defs><marker id="r4propose-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"/></marker><marker id="r4propose-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker><marker id="r4propose-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"/></marker><marker id="r4propose-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"/></marker></defs><g><rect x="24" y="32" width="280" height="100" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="64" >Discussion outcome</text><text class="course-figure__small" x="44" y="90" >what we replace,</text><text data-continues class="course-figure__small" x="44" y="112" >which fields we clear</text></g><path d="M304 82H380" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4propose-arrow-green)"/><text class="course-figure__small" x="342" y="64" text-anchor="middle">create</text><g><rect x="380" y="32" width="450" height="100" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="400" y="64" >limit-credit-amount</text><text class="course-figure__small" x="400" y="90" >proposal, diff, tasks</text><text class="course-figure__small" x="400" y="112" >design.md is reviewed by the architect</text></g><path d="M830 82H906" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4propose-arrow-green)"/><text class="course-figure__small" x="868" y="64" text-anchor="middle">link</text><g><rect x="906" y="32" width="270" height="100" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="926" y="64" >Traceability table</text><text class="course-figure__small" x="926" y="90" >all headings</text><text data-continues class="course-figure__small" x="926" y="112" >are linked</text></g></svg></div><figcaption>Training diagram: confirmed outcome → new change → updated traceability table.</figcaption></figure>',
    },
    actions: [
      'In the same session, send the message for the change draft (command <code>Propose</code>).',
      'Read every line of the created files: the proposal, new and refined requirements, the solution design description and the tasks. The architect writes design.md; the model prepared the draft at the analyst\'s request; in step <a href="#step-09">“Independent review by a model, then by people”</a> further down this page, a new Kilo task without the draft history (or another approved model) will review it independently, then the architect will review it and leave a comment.',
      'Update the traceability table from the actual sources: every requirement heading in all received main specs and active changes must have a row with its source, file path, number, and status. Add rows for the new change. Keep the number and status of every inherited row, and count rows from the files, not from a fixed number.',
      'Do not run transfer, archiving, or sync; after creating the change, move on to a separate model review.',
    ],
    why: 'The change depends on each actual change and replaces only confirmed expectations. The architect writes design.md; the model prepares the draft at the analyst\'s command; independent review in step <a href="#step-09">“Independent review by a model, then by people”</a> further down this page comes before the architect\'s review.',
    links: [['Change document template', 'https://openspec.dev/docs/schemas/spec-driven']],
    result:
      'A new change limit-credit-amount has been created in the repository with the full package per the template. It depends on all actual active changes and holds only confirmed replacements and fields. The code was not changed.',
    trouble:
      'If the model lost a change, invented a missing change or field, created shared main branch state, changed the service version or proposed an implementation, stop at this step and return it to the confirmed results of the reconciliation and discussion. Continue a partial new change; do not duplicate it.',
    advanced:
      '<details class="beginner-extra"><summary>Advanced option · OpenCode · personal computer only</summary><div class="beginner-extra__body"><p>Use the continued OpenCode session from <a href="#step-03">step 3 “Prepare the environment with the project skill”</a>. The requirements folder is the same, on branch <code>course/&lt;LOGIN&gt;/stage-4-amount-limits</code>. Send the same message unchanged to create the change draft, including the explicit <code>--store sdd-credit-calculator-product-meta</code>.</p><p>The result and boundaries are the same: the new change limit-credit-amount depends on all actual active changes. The source changes and code stay unchanged, the service version is kept, and no transfer, archiving, or sync is performed. After creation, the structure is validated and work stops for review.</p></div></details>',
    screenshots: [
      {
        src: 'assets/route-r4-vscode-propose-result.png',
        previews: [
          {
            src: 'assets/route-r4-vscode-propose-result-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r4-vscode-propose-result-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'VS Code: proposal.md of the new limit-credit-amount change is open in the test copy of the requirements; design.md, tasks.md, and spec.md are visible next to it.',
        caption:
          'Expected change files in VS Code during a one-off check. Replacing 101 ₽ with 10,001 ₽ here is a test assumption, not an agreed decision; the screenshot does not confirm a request or approval.',
      },
    ],
    example: {
      label: 'User message in Kilo',
      i18nPre: 'prompt',
      content:
        'Use OpenSpec Propose for a new limit-credit-amount Change in Store sdd-credit-calculator-product-meta with explicit --store and a verified root. Create proposal, delta specs, design, and tasks based on the confirmed grill.\nRead every actual imports.activeChanges entry from docs/course/planning-provenance.json; the new Change depends on all of them. openspec/specs may be empty—that is expected until the accepted Change is archived: openspec archive will assemble the main spec. Do not create or invent a starting state in openspec/specs.\nRange: 10,000–100,000,000 ₽ inclusive; outside it, clear only the results confirmed by the grill to actually exist. Replace exactly the conflicting expectations found with the new change description (delta), preserve the original Changes, and do not add absent fields or Changes. In the full example, use the two 101 ₽ expectations and the example 10,001 ₽ / 0% / 2 months → payment 5,001 ₽, total 10,001 ₽, overpayment 0 ₽; in the short route, use the narrower contract that actually exists.\nUpdate traceability and leave all implementation tasks incomplete. Do not change code or the pinned service version, and do not run Apply, archive, or sync. Validate the structure and stop for review.',
    },
    nextUse: { href: '#step-09' },
  },
];
