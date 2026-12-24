import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'What SDD is: from a wish to a testable requirement',
    actions: [
      'Read the definition: SDD stands for Specification-Driven Development. The team first records what changes, within what scope and how the result will be verified, and only then writes code.',
      'A Spec has five sections: goal and scope, requirements and scenarios, design notes, open questions, and definition of done. Work follows a cycle: Spec → quality checks → implementation → confirmations → correction.',
      'Distinguish three things: <strong>requirement</strong> — what should happen; <strong>implementation</strong> — how it is done in code; <strong>verification</strong> — how we confirm the implementation matches.',
      'In the diagram, find the data, the action and the expected result in the testable scenario.',
    ],
    why: 'A model writes and edits documents quickly, so every change must be verifiable. The “Given / When / Then” form (GIVEN / WHEN / THEN in OpenSpec) makes behavior observable; the word SHALL means “must”. Implementation remains a separate stage.',
    result:
      'You can tell a requirement from implementation and verification and explain why the requirement is written before code. You will write down testable behavior in course step 1 and move it to OpenSpec in course step 3.',
    links: [],
    trouble:
      "Find the input data, the action and the expected result in the requirement. If the result can't be observed, refine the wording with your curator.",
    advanced: null,
    example: {
      label: 'Wish → testable calculator scenario',
      content:
        'Given: an amount of 120,000 ₽, a rate of 0%, a term of 12 months.\nWhen: “Calculate” is clicked.\nThen: the monthly payment is 10,000 ₽.',
    },
    screenshots: [],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 154" role="img" aria-labelledby="sdd-checkable-t sdd-checkable-d" data-narrow="steps"><title id="sdd-checkable-t">From request to review</title><desc id="sdd-checkable-d">A vague wish becomes data, an action and an observable calculator result.</desc><defs><marker id="sdd-checkable-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Wish</text><text class="course-figure__small" x="44" y="86">“The calculator should be easy to understand”</text><text class="course-figure__small" x="44" y="110">There\'s no way to tell whether it\'s met.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#sdd-checkable-arrow)"/><g><rect x="432" y="24" width="336" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Given / When</text><text class="course-figure__small" x="452" y="86">Given: 120,000 ₽, 0%, 12 months.</text><text class="course-figure__small" x="452" y="110">When: “Calculate” is clicked.</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#sdd-checkable-arrow)"/><g><rect x="840" y="24" width="336" height="110" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">Then</text><text class="course-figure__small" x="860" y="86">Payment: 10,000 ₽.</text><text class="course-figure__small" x="860" y="110">The result can be checked against a number.</text></g></svg></div><figcaption>A requirement sets the expected behavior; verification compares the implementation\'s result against it.</figcaption></figure>',
    },
    nextUse: { href: '#step-02' },
  },
  {
    title: 'Where requirements and changes live',
    actions: [
      'Trace how the main specs connect to the change folder and the archive.',
      'Using the table, name the author, the reader and when each file is used.',
      `Read the lifecycle: a change is created, and its form is checked by <code>validate</code>, people check the meaning, and after implementation the developer archives the accepted change. More in the prep “Why change the process”, <a href="p1-zachem.html#step-05">step 5 “The life of one change”</a>.`,
    ],
    why: '<code>openspec validate</code> checks the form of documents; review checks meaning and completeness against the <a href="s2-review.html#acceptance-rule">acceptance rule</a>. <code>design.md</code> is needed if data, integrations (links to other systems), security or performance are affected; if there\'s disagreement, the architect is brought in.',
    result:
      "You can tell apart current requirements, the proposed delta and the history of accepted changes. In course step 3 you will prepare your own change. In course step 5 the same files live in the product's requirements store.",
    links: [
      [
        'Further reading: the full OpenSpec cycle, an article by Haulmont on Habr',
        'https://habr.com/ru/companies/haulmont/articles/1085536/',
      ],
    ],
    trouble:
      'Start with proposal.md, which explains the why. The behavior delta is in specs/…/spec.md, and tasks.md sets the order of work. design.md appears when indicated.',
    advanced: null,
    screenshots: [],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 202" role="img" aria-labelledby="sdd-files-t sdd-files-d" data-narrow="steps"><title id="sdd-files-t">OpenSpec file map</title><desc id="sdd-files-d">Main specs are the baseline. The change folder contains the proposal, the delta and the tasks, plus design when indicated. After acceptance and implementation, the delta updates the main spec and the folder is kept in the archive.</desc><defs><marker id="sdd-files-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="158" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">openspec/specs/</text><text class="course-figure__small" x="44" y="86">Main specs.</text><text class="course-figure__small" x="44" y="110">Current accepted requirements.</text><text class="course-figure__small" x="44" y="134">Read by all participants.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#sdd-files-arrow)"/><g><rect x="432" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">openspec/changes/&lt;name&gt;/</text><text class="course-figure__small" x="452" y="86">proposal.md — why we change it</text><text class="course-figure__small" x="452" y="110">specs/…/spec.md — delta</text><text class="course-figure__small" x="452" y="134">design.md — only when indicated</text><text class="course-figure__small" x="452" y="158">tasks.md — work items and checks</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#sdd-files-arrow)"/><g><rect x="840" y="24" width="336" height="158" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">openspec/changes/archive/</text><text class="course-figure__small" x="860" y="86">History of the accepted change.</text><text class="course-figure__small" x="860" y="110">Kept after implementation.</text><text class="course-figure__small" x="860" y="134">Delta → main spec.</text></g></svg></div><table class="course-figure__table" tabindex="0"><caption>Who writes and who reviews</caption><thead><tr><th scope="col">File</th><th scope="col">Author and timing</th><th scope="col">Reader</th></tr></thead><tbody><tr><th scope="row">proposal.md</th><td>Change author — before the scope is agreed</td><td>Review: product owner, analyst, tech lead; assignee</td></tr><tr><th scope="row">specs/…/spec.md</th><td>Analyst — before implementation</td><td>Review: product owner, analyst, tech lead; author of the checks</td></tr><tr><th scope="row">design.md</th><td>Architect — when indicated, before code; a model can prepare the draft</td><td>Tech lead and analyst</td></tr><tr><th scope="row">tasks.md</th><td>The assignee prepares the plan and closes it after the result is verified</td><td>The decision owner (in the example, the product owner) accepts the work</td></tr></tbody></table><figcaption>The main spec is never edited by hand: archiving the change updates it once the implementation is accepted and verified.</figcaption></figure>',
    },
    nextUse: { href: '#step-03' },
  },
];
