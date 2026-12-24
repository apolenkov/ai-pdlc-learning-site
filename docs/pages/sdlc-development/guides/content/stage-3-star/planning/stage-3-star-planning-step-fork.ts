import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Work through the decision point only if one remains',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 224" role="img" aria-labelledby="r4explore-t r4explore-d" data-narrow="steps" ><title id="r4explore-t">Decision point: compare and choose</title><desc id="r4explore-d">Open questions are compared across options without editing files; a human confirms the chosen decision, and if there are no questions, the step is skipped.</desc><defs><marker id="r4explore-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"/></marker><marker id="r4explore-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker><marker id="r4explore-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"/></marker><marker id="r4explore-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"/></marker></defs><g><rect x="24" y="32" width="260" height="170" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="64" >Open questions</text><text class="course-figure__small" x="44" y="90" >after discussion</text><text class="course-figure__small" x="44" y="112" >you decide</text><text class="course-figure__small" x="44" y="134" >example: boundaries,</text><text data-continues class="course-figure__small" x="44" y="156" >fractions, reset,</text><text data-continues class="course-figure__small" x="44" y="178" >clearing results</text></g><path d="M284 71H360" fill="none" stroke="#3f6f88" stroke-width="2.5" marker-end="url(#r4explore-arrow-blue)"/><text class="course-figure__small" x="322" y="53" text-anchor="middle">compare</text><path d="M284 165H360" fill="none" stroke="#3f6f88" stroke-width="2.5" marker-end="url(#r4explore-arrow-blue)"/><g><g><rect x="360" y="32" width="300" height="78" rx="12" fill="#fff6e3" stroke="#a86716" stroke-width="1.5"/><text class="course-figure__title" x="380" y="64" >Option A</text><text class="course-figure__small" x="380" y="90" >pros and cost</text></g><g><rect x="360" y="126" width="300" height="78" rx="12" fill="#fff6e3" stroke="#a86716" stroke-width="1.5"/><text class="course-figure__title" x="380" y="158" >Option B</text><text class="course-figure__small" x="380" y="184" >pros and cost</text></g></g><path d="M660 71C700 71,700 118,760 118" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4explore-arrow-green)"/><path d="M660 165C700 165,700 118,760 118" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4explore-arrow-green)"/><text class="course-figure__small" x="710" y="55" text-anchor="middle">select</text><g><rect x="760" y="32" width="416" height="170" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="780" y="64" >Chosen decision</text><text class="course-figure__small" x="780" y="90" >You confirm the outcome.</text><text class="course-figure__small" x="780" y="112" >If there are no questions left,</text><text data-continues class="course-figure__small" x="780" y="134" >write this to the file</text><text data-continues class="course-figure__small" x="780" y="156" >and skip the comparison step:</text><text data-continues class="course-figure__small" x="780" y="178" >the decision is yours.</text></g></svg></div><figcaption>Training diagram: questions → comparison of options → confirmed decision.</figcaption></figure>',
    },
    actions: [
      'Read the open questions from the discussion. If all significant decisions have been made, confirm as a human that there is no decision point, record that the step was skipped and move on to creating the change.',
      'Send the message below only if an important choice between options remains (a genuine decision point). The model compares the options against the current documents but does not change any files.',
      'After choosing, confirm the outcome. Work through the decision point only if questions remain after the discussion; do not repeat a decision that has already been made.',
    ],
    links: [['OpenSpec: official documentation', '../corporate-resources.html#external-resources']],
    result:
      'You have confirmed the chosen decision, or that there is no decision point and the step is skipped; you can create the change.',
    trouble:
      'If the analysis only restates a decision already made or starts writing the change, stop it and return to the confirmed discussion outcome.',
    advanced:
      '<details class="beginner-extra"><summary>Advanced option · OpenCode · personal computer only</summary><div class="beginner-extra__body"><p>At a real decision point, send the same message unchanged in the continued OpenCode session from <a href="#step-03">step 3 “Prepare the environment with the project skill”</a>. Stay in the same requirements folder on the branch <code>course/&lt;LOGIN&gt;/stage-4-amount-limits</code>. The result is the same: the options are compared against the store documents and the actual active changes, without editing files or creating a change; you confirm the outcome.</p></div></details>',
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
        alt: 'The Kilo panel in VS Code: the model reports that no unresolved questions remain and no option analysis is needed.',
        caption:
          'The same real screenshot of the answers to the questions. In this example no open questions remain, so the step is skipped without a walkthrough with the model. The screenshot shows only the skip, not a walkthrough. At a genuine decision point, use the “Only if a decision point remains” message.',
      },
    ],
    example: {
      label: 'Only if a decision point remains',
      i18nPre: 'prompt',
      content:
        'Use OpenSpec Explore only for the unresolved questions listed from the discussion (grill). Compare options and consequences using the current Store documents and all active Changes; ask questions to support a choice. Do not change files or create a Change. After the choice, update the outcome and wait for my confirmation.',
    },
    nextUse: { href: '#step-08' },
    why: 'Discussion is needed only for an unresolved choice between acceptable options. If the choice is already confirmed, you can skip this step; the bank integration description in design.md remains part of <a href="#step-08">of step 8 “Create the amount limit change”</a>.',
  },
];
