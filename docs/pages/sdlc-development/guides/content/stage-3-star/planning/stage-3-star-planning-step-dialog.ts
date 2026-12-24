import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Discuss the requirement with the model through questions',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 152" role="img" aria-labelledby="r4grill-t r4grill-d" data-narrow="steps" ><title id="r4grill-t">Model questions and the confirmed list</title><desc id="r4grill-d">Intent 2 is discussed through questions with the model: the model asks about facts and the human answers; the outcome is a confirmed list of expectations to be replaced.</desc><defs><marker id="r4grill-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"/></marker><marker id="r4grill-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker><marker id="r4grill-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"/></marker><marker id="r4grill-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"/></marker></defs><g><rect x="24" y="32" width="300" height="100" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="64" >Intent 2</text><text class="course-figure__small" x="44" y="90" >amount limit from the bank system</text><text class="course-figure__small" x="44" y="112" >architect marker</text></g><path d="M324 82H404" fill="none" stroke="#3f6f88" stroke-width="2.5" marker-end="url(#r4grill-arrow-blue)"/><text class="course-figure__small" x="364" y="64" text-anchor="middle">questions</text><g><rect x="404" y="32" width="340" height="100" rx="12" fill="#e4edf2" stroke="#3f6f88" stroke-width="1.5"/><text class="course-figure__title" x="424" y="64" >The model asks</text><text class="course-figure__small" x="424" y="90" >based on the cross-check results</text><text class="course-figure__small" x="424" y="112" >no more than 5 questions</text></g><path d="M744 82H824" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4grill-arrow-green)"/><text class="course-figure__small" x="784" y="64" text-anchor="middle">answers</text><g><rect x="824" y="32" width="352" height="100" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="844" y="64" >List confirmed</text><text class="course-figure__small" x="844" y="90" >what we replace</text><text data-continues class="course-figure__small" x="844" y="112" >with the new diff</text></g></svg></div><figcaption>Training diagram: idea → model\'s questions → confirmed list of replacements.</figcaption></figure>',
    },
    actions: [
      'In the current model session, send the two short messages below, waiting for the reply to the first: first a file check without edits, then a question-driven discussion — the ready-made question-driven discussion skill from the project folder (<code>grill-with-docs</code>) — based on confirmed facts.',
      'Be sure to read the actual contents and find every old successful expectation with an amount below the new minimum, as well as every result field that actually exists.',
      'In the full example, confirm the exercise conditions: the bounds are inclusive; fractional amounts are allowed; an error clears the payment, the total amount, and the overpayment. The two expectations for 101 ₽ are replaced with new ones for 10,001 ₽ / 0% / 2 months: payment 5,001 ₽, total amount 10,001 ₽, overpayment 0 ₽.',
      'In the short route, do not invent add-payment-summary, a second 101 ₽ expectation, a total amount, or an overpayment. Record the actual number of conflicts and fields, agree on replacing only the affected expectations with a valid example, and keep all unaffected scenarios.',
      'The model consolidates the answers into decisions; confirm the outcome and the list of open questions, then decide whether a fork remains for the next step. Without your confirmation, there is no decision.',
    ],
    why: 'Confirm the exercise conditions after checking the files. The architect writes design.md, and the model prepares the draft; in step <a href="#step-09">“Independent review by a model, then by people”</a> further down this page, a new Kilo task without the draft history (or another approved model) will review it independently, then the architect will check the connection to the bank and leave a comment.',
    links: [],
    result:
      'The file check came back with links: the store, active changes, result fields and passing expectations below 10,000 ₽. You confirmed the exercise conditions and the list of replacements: two expectations are affected in the full example. The source files are preserved.',
    trouble:
      'This is a training exercise. Answer on behalf of a hypothetical analyst only with the label “training assumption”. Acceptance requires approval under the acceptance rule. Do not edit or delete the original changes. Stop the model if it changes documents, deletes old scenarios, invents a missing field or change, or calculates the total as rounded payment × term. At this point you need questions and a confirmed decision. If Kilo was cut off by the response length limit or did not return a result usable for the next step, the step is incomplete: do not move on to the walkthrough with the model or to creating the change. Save the visible error and the model name, and contact the organizer. Do not raise the limit yourself.',
    advanced:
      '<details class="beginner-extra"><summary>Advanced option · OpenCode · personal computer only</summary><div class="beginner-extra__body"><p>If Kilo is unavailable, continue working in the OpenCode session from <a href="#step-03">step 3 “Prepare the environment with the project skill”</a>. Stay in the same requirements folder on the branch <code>course/&lt;LOGIN&gt;/stage-4-amount-limits</code>. Then send the same two messages one at a time, waiting for the reply to the first.</p><p>The constraints are the same: cross-check without edits, no more than 5 questions and 3 recommendations; files and changes stay unchanged, and decisions and open questions await your confirmation.</p></div></details>',
    screenshots: [
      {
        src: 'assets/route-r4-kilo-grill-result-current.jpg',
        previews: [
          {
            src: 'assets/route-r4-kilo-grill-result-current-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r4-kilo-grill-result-current-1146.webp',
            width: 1146,
          },
        ],
        width: 1146,
        height: 603,
        alt: "The Kilo panel in VS Code: the model's response with questions about the limit-credit-amount change and a corrected scenario count.",
        caption:
          'A real screenshot of a conversation with the model about the training change limit-credit-amount, taken in a temporary working copy: it shows the corrected scenario count, and the model reports no unresolved questions. Recount the scenarios in your own files and confirm the exercise conditions. The screenshot does not confirm any new decisions, changed files or human approval.',
      },
    ],
    example: {
      label: 'Message 1 in Kilo · cross-check without edits',
      i18nPre: 'prompt',
      content:
        'Check the Store id/root and read CONTEXT.md, product.yaml, services.lock.yaml, docs/course/planning-provenance.json, every imports.activeChanges, and docs/course/requirements-traceability.md. Read .workspace/planning/stage-3 and .workspace/services/credit-calculator as context only: both snapshots are read-only; requirements may be changed only under openspec/ in the requirements checkout root; do not substitute the pinned service version for the planning SHA.\nReply briefly with file links: the current Store, actual active Changes, result fields that actually exist, and every successful expectation below 10,000 ₽. Only inspect the inventory (list what you find)—do not change anything or create a Change.',
    },
    examples: [
      {
        label: 'Message 2 in Kilo · discussion through questions',
        i18nPre: 'prompt',
        content:
          'Use the original project skill grill-with-docs based on the confirmed inventory facts. Discuss limit-credit-amount: amounts from 10,000 to 100,000,000 ₽ inclusive; outside the range, show an error and “—” in every result that actually exists.\nClarify inclusive boundaries, neighboring values, fractional amounts, and reset/switch/error recovery. Ask which of the actually found conflicting expectations should be replaced by the new change description (delta); leave the original Changes unchanged. The full example expects two scenarios for 101 ₽ and three result fields; if add-payment-summary is absent, do not invent a second conflict, total amount, or overpayment.\nAsk no more than 5 questions and give no more than 3 recommendations. Do not invent answers, change files, or create a Change—wait for my answers, then list decisions and open questions and wait for my confirmation.',
      },
    ],
    nextUse: { href: '#step-07' },
  },
];
