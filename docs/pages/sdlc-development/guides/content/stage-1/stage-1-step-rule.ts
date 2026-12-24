import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Refine the rule and scenario',
    actions: [
      'In VS Code, open <code>specification.md</code> in the root of the same repository. In the section <strong>“Requirements and scenarios”</strong> add the rule to the subsection <strong>“RULES”</strong>, and the new scenario next to the other scenarios. Do not move them to notes or “Open questions”.',
      'In the section <strong>“Open questions”</strong> remove the already resolved question about the previous result and leave the sentence “There are no open questions in this exercise”. Do not keep both a question and its answer.',
      'Keep the four original scenarios: after the edit, the document should have five scenarios in total. Read both sections, then move on to reviewing the diff between versions.',
    ],
    model: {
      prompt:
        'Read specification.md; read README.md only if it exists. Help refine the learning credit calculator specification.\n\nExercise decision: When input is invalid, clear the previous result and display “—”; identify the invalid field in the message.\nFirst, 120,000 ₽, 0%, 12 months → 10,000 ₽; then a term of 1.5 months → an error and “—” instead of a result.\n\nIf this decision is already included, review it without duplicating it. Preserve the four original scenarios. If there is a material contradiction, ask a question. Otherwise, show the exact proposed changes and wait for confirmation. Do not edit files automatically or invent test results.',
      does: 'Reads specification.md and suggests precise edits to the rule and scenario in Ask mode (the model answers questions and does not change files).',
      check: [
        'Continue in the same project and your personal branch for course step 1; check the folder and branch in VS Code.',
        'Check the suggestions against the Intent: after invalid input, the previous result is cleared to “—” and the message names the field; the four original scenarios are preserved, five in total.',
        'Accept suitable suggestions or reject them with a reason; apply only the accepted edits. If a decision is already in place, do not duplicate it.',
        'The model does not approve on behalf of people. After review, save the edits in the same personal branch.',
      ],
    },
    result:
      '“Requirements and scenarios” contains the exact rule and a fifth scenario; the resolved question is removed and the four original scenarios are kept.',
    links: [],
    trouble:
      'If <code>specification.md</code> not found; check the root with <code>git rev-parse --show-toplevel</code>. If the rule is already there, check the existing decision and do not add a duplicate; if the resolved question is still in the list, delete it.',
    advanced: null,
    example: {
      label: 'Exercise statement',
      content:
        'When input is invalid, clear the previous result and display “—”; identify the invalid field in the message.\nFirst, 120,000 ₽, 0%, 12 months → 10,000 ₽; then a term of 1.5 months → an error and “—” instead of a result.',
    },
    screenshots: [
      {
        src: 'assets/route-r1-vscode-specification-editor.png',
        previews: [
          {
            src: 'assets/route-r1-vscode-specification-editor-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r1-vscode-specification-editor-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'The VS Code editor with specification.md open: the added rule and scenario are marked with change indicators, the file version is not saved yet; the status bar shows the personal branch.',
        caption:
          'Edit in progress: the new rule and scenario are already in specification.md but not yet saved as a version. The frame shows the demo branch course/demo/stage-1-error-result instead of your course/your_login/…',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 174" role="img" aria-labelledby="r1-rule-t r1-rule-d" data-narrow="steps"><title id="r1-rule-t">Error rule and testable scenario</title><desc id="r1-rule-d">On invalid input, the old result is cleared. The scenario links a successful calculation to a term error; the rule and scenario are written into the requirements, and the resolved question is removed.</desc><defs><marker id="r1-rule-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="340" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">Given · successful calculation</text><text class="course-figure__small" x="36" y="82">120,000 ₽ · 0% · 12 months</text><text class="course-figure__small" x="36" y="106">Result: 10,000 ₽</text><text class="course-figure__small" x="36" y="130">Input data for the fifth scenario</text></g><g><rect x="430" y="20" width="340" height="134" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="450" y="52">When · invalid term</text><text class="course-figure__small" x="450" y="82">Changing the term to 1.5 months</text><text class="course-figure__small" x="450" y="106">The error rule fires</text><text class="course-figure__small" x="450" y="130">Action to check the result</text></g><g><rect x="844" y="20" width="340" height="134" rx="12" fill="#e3f0ea" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="864" y="52">Then · clear result</text><text class="course-figure__small" x="864" y="82">Error at the term field</text><text class="course-figure__small" x="864" y="106">“—” instead of the previous result</text><text class="course-figure__small" x="864" y="130">The old result is no longer visible</text></g><path d="M356 87H430" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r1-rule-arrow)"/><path d="M770 87H844" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r1-rule-arrow)"/></svg></div><figcaption>The rule and scenario go in “Requirements and scenarios”. Remove the resolved item from “Open questions”; the four original scenarios stay.</figcaption></figure>',
    },
    nextUse: { href: '#step-05' },
    why: 'A testable rule links the original Intent to specific expected behavior.',
  },
];
