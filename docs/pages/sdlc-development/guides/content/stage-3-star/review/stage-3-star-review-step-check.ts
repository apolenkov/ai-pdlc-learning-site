import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Independent model review, then human review',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 150" role="img" aria-labelledby="r4review-t r4review-d" data-narrow="steps"><title id="r4review-t">Draft, independent review, human decisions, and approval</title><desc id="r4review-d">The model prepares the draft; a new Kilo task without the draft history (or another approved model) reviews only the files. A human accepts the comments or rejects them with a reason; after Commit, Push and creating the MR in the next step, the product owner gives approval, and the analyst, tech lead and architect leave comments per the acceptance rule. Here the architect is involved because of the bank integration.</desc><defs><marker id="r4review-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="248" height="106" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="40" y="55">The model prepares</text><text class="course-figure__small" x="40" y="85">change draft</text><text class="course-figure__small" x="40" y="109">proposal, specs, design, tasks</text></g><path d="M272 77H292" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4review-arrow)"/><g><rect x="292" y="24" width="248" height="106" rx="12" fill="#e4edf2" stroke="#3f6f88" stroke-width="1.5"/><text class="course-figure__title" x="308" y="55">Independent review</text><text class="course-figure__small" x="308" y="85">new session or another model</text><text class="course-figure__small" x="308" y="109">read-only access and comments</text></g><path d="M540 77H560" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4review-arrow)"/><g><rect x="560" y="24" width="248" height="106" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="576" y="55">You decide</text><text class="course-figure__small" x="576" y="85">accept and fix</text><text class="course-figure__small" x="576" y="109">reject with a reason</text></g><path d="M808 77H828" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4review-arrow)"/><g><rect x="828" y="24" width="348" height="106" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="844" y="55">Human approval</text><text class="course-figure__small" x="844" y="85">product owner approval, comments</text><text data-continues class="course-figure__small" x="844" y="109">the analyst, the tech lead, and, here, the architect</text></g></svg></div><div class="course-figure__viewport" role="group" tabindex="0" aria-label="Example review comments with horizontal scrolling in a narrow window"><table class="course-figure__table" tabindex="0"><caption>Intent 2 · model comment → human decision → why</caption><thead><tr><th scope="col">Model comment</th><th scope="col">Human decision</th><th scope="col">Why</th></tr></thead><tbody><tr><th scope="row">In the full example: “The second 101 ₽ expectation is not replaced”</th><td>Correct: accept and replace with an expectation for 10,001 ₽.</td><td>Calculation below 10,000 ₽ is not allowed. The short route has no second expectation, so such a finding is false. Check against the files.</td></tr><tr><th scope="row">“What does the customer see if the bank system does not respond?”</th><td>An open question for the product owner; the analyst adds the agreed scenario, and the architect refines the design in <code>design.md</code>.</td><td>Intent 2 says nothing about this. The gap is real, but the model\'s answer is not a decision in itself.</td></tr><tr><th scope="row">“Include the fee in the payment”</th><td>Incorrect: reject with a reason.</td><td>Intent 2, section “Boundaries”: “We do not change the formula.”</td></tr><tr><th scope="row">“Fix the code right away / run Apply”</th><td>Incorrect: reject with a reason.</td><td>This is the analysis stage: we do not change the code, and the implementation tasks remain unfinished.</td></tr></tbody></table></div><figcaption>Training diagram: independent file-based review → human decisions → human approval. The review task does not edit anything.</figcaption></figure>',
    },
    actions: [
      'Open <strong>a new Kilo task</strong> in the same requirements folder with the same approved model, without the draft history. If the organizer named a different approved model, use it for a separate review. Send the critical review message from the first block: the reviewing task only reads files and writes comments with file and line references; it edits nothing and gives no approval.',
      'Check each review comment against the files: accept and fix it, or reject it with a reason. Pass any open question to the product owner; the analyst will add the agreed scenario, and the architect will refine the design in design.md. Send the “After resolving review comments” message with your list of accepted comments to <strong>the original Kilo task</strong>, where you prepared the draft; the review task stays read-only.',
      'Recount the final set of requirements (what stays, what is replaced, what is added) from your files: unchanged + replaced + new scenarios. Separately count the incomplete tasks in all active changes.',
      'Recount the actual requirement headings in the main specs and in each active change, and match them to the traceability table rows by source and file path. Check that the number and status of every inherited row are preserved and that the new rows are correct; approval is not replaced by an invented status.',
      'After the fixes, read the files again and recount the contents. In VS Code: before Commit, record the actual contents and links in docs/course/requirements-traceability.md; on the short route, record only existing changes, scenarios, unfinished tasks, replaced expectations and result fields. The fix check ends here; request human approval only after publishing the MR in the next step.',
    ],
    why: 'A new task without the draft history helps you get independent findings, but it does not guarantee that all errors will be found. Check the findings against the files; count a replacement once, in the new version.',
    links: [],
    gitNote: 'No Git command is needed to edit the text.',
    result:
      'The independent model review is complete; each finding has been accepted and fixed, or rejected by a human with a reason. The actual scenarios and incomplete tasks have been recounted from the files, and the contents and links were recorded before the review. The documents are ready to be saved and published; human approval has not been obtained yet.',
    trouble:
      'If the report adds up repeated blocks about one change, accepts both the old example being replaced and the new minimum, invents a second change or field, or changes a status to fit the count, return a specific comment. Do not rely on a single summary or a single automated check.',
    advanced:
      '<details class="beginner-extra"><summary>Advanced option · OpenCode · personal computer only</summary><div class="beginner-extra__body"><p>In the same requirements folder on the branch <code>course/&lt;LOGIN&gt;/stage-4-amount-limits</code> open a new OpenCode session without the draft history; if the organizer named a different approved model, use it.</p><p>Send the critical review message: this session only reads. Sort the comments by file and pass the accepted ones to the original session from <a href="#step-03">step 3 “Prepare the environment with the project skill”</a>. Then repeat the strict validation and the recount, and prepare the verified fixes for Commit and publishing.</p><p>Get human approval only after you create the MR in the next step. The source changes stay unchanged, the code is not touched, and the transfer is not run.</p></div></details>',
    screenshots: [
      {
        src: 'assets/route-r4-kilo-review-result-current.jpg',
        previews: [
          {
            src: 'assets/route-r4-kilo-review-result-current-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r4-kilo-review-result-current-1152.webp',
            width: 1152,
          },
        ],
        width: 1152,
        height: 604,
        alt: "Kilo's response after reading proposal.md and design.md: the review boundaries are listed; the related code from the service copy is unavailable and was not checked.",
        caption:
          'Kilo: an example of a critical review of proposal.md and design.md. The answer points out the limits of the review: the related code is not available here. This is not a full requirements review and not human approval. Label 1: review limitation — the related code is unavailable.',
        markers: [
          {
            label: '1',
            left: 18,
            top: 77.5,
            width: 72,
            height: 10,
          },
        ],
      },
    ],
    example: {
      label: 'Message for the critical review',
      i18nPre: 'prompt',
      content:
        'Conduct an independent critical review of limit-credit-amount with explicit --store sdd-credit-calculator-product-meta and a verified root. You cannot see the draft history: compare only proposal.md, specs, design.md, and tasks.md with Intent 2, docs/course/planning-provenance.json, every inherited Change, and docs/course/requirements-traceability.md. Read .workspace files only.\nCheck the range, every result that actually exists and must be cleared, reset/switch/error recovery, and the math for every replacement example written down. The full example has two old expectations for 101 ₽ and three results: 10,001 ₽ / 0% / 2 months → payment 5,001 ₽, total 10,001 ₽, overpayment 0 ₽; calculate from the unrounded payment. In the short route, do not invent a second expectation, add-payment-summary, or its fields. Distinguish unchanged, replaced, and new scenarios; do not count repeated MODIFIED blocks twice.\nCheck the identifier and status of every inherited row and whether new ones are allowed. For each finding, return the file path, line number, and reason; separate errors from open questions. Do not fix anything; do not run code, Apply, archive, or sync, and do not close implementation tasks.',
    },
    examples: [
      {
        label: 'After resolving review comments · to the original Kilo task',
        i18nPre: 'prompt',
        content:
          'Fix only the findings I accepted in limit-credit-amount and traceability. Do not change the original Changes. Repeat strict validation and recalculate the final contract from the files: unchanged + replaced + new scenarios; count each replacement once in its new revision and do not duplicate MODIFIED blocks. Separately count incomplete tasks for each active Change. Do not tune the numbers to match the example or add scenarios to reach a count. Preserve all three Changes in the full example; in the short route, list the actual narrower set, replacements, and fields without adding an absent Change. Do not change code; do not run Apply/archive/sync.',
      },
    ],
    nextUse: { href: '#step-10' },
  },
];
