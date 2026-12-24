import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Open the step 5 “Product context” task in Jira',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 152" role="img" aria-labelledby="r4jira-t r4jira-d" data-narrow="steps" ><title id="r4jira-t">The step 5 task links the report and the change file</title><desc id="r4jira-d">Jira stores a link to the setup report, then the requirement is discussed with the model; the range is recorded in the change file in step 8, and the link to the file or MR is added in Jira in step 10.</desc><defs><marker id="r4jira-arrow-paper" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c6c9be"/></marker><marker id="r4jira-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker><marker id="r4jira-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#a86716"/></marker><marker id="r4jira-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#3f6f88"/></marker></defs><g><rect x="24" y="32" width="300" height="100" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="64" >Preparation report</text><text class="course-figure__small" x="44" y="90" >base, versions,</text><text data-continues class="course-figure__small" x="44" y="112" >change list</text></g><path d="M324 82H404" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r4jira-arrow-green)"/><text class="course-figure__small" x="364" y="64" text-anchor="middle">attach</text><g><rect x="404" y="32" width="340" height="100" rx="12" fill="#fff6e3" stroke="#a86716" stroke-width="1.5"/><text class="course-figure__title" x="424" y="64" >Step 5 task in Jira</text><text class="course-figure__small" x="424" y="90" >report, link in step 10</text><text class="course-figure__small" x="424" y="112" >range in file (step 8)</text></g><path d="M744 82H824" fill="none" stroke="#3f6f88" stroke-width="2.5" marker-end="url(#r4jira-arrow-blue)"/><text class="course-figure__small" x="784" y="64" text-anchor="middle">next</text><g><rect x="824" y="32" width="352" height="100" rx="12" fill="#e4edf2" stroke="#3f6f88" stroke-width="1.5"/><text class="course-figure__title" x="844" y="64" >Back to the model</text><text class="course-figure__small" x="844" y="90" >discuss the requirement</text><text data-continues class="course-figure__small" x="844" y="112" >based on the facts in the report</text></g></svg></div><figcaption>Training diagram: report → step 5 task in Jira → discussion with the model (link to the file or MR in step 10).</figcaption></figure>',
    },
    actions: [
      "In the browser, open the Task assigned to you personally in your team's project. If there is none, create a task with the agreed parent and the title “Limit the allowed loan amount in the training calculator”, and assign it to yourself (assignee — <code>Assignee</code>, your account): this is your personal task for course step 5. Jira issue creation form (Create Issue): type Task; fill in Summary (title) and description; leave Priority as Medium; the Assignee is you.",
      'Attach the final setup report from <a href="#step-03">step 3 “Prepare the environment with the project skill”</a> or an agreed link to it: it contains the check of the assigned base, the separate planning and service versions, the store and the actual list of active changes. Do not copy the version numbers into Jira again; do not attach secrets. Snapshots in the folder <code>.workspace</code> — read-only.',
      'Use the condition from the block below as the training prompt for the model. You will record the range in the change file in step 8 and add a link to the change file or MR in Jira after pushing the branch in step 10. The full example is the set with add-reset-and-years-term and add-payment-summary, which includes the payment, total amount, and overpayment. The short route is the set without add-payment-summary. Use only the actual fields and scenarios.',
    ],
    links: [],
    result:
      'The personal step 5 task is open in Jira with the setup report attached. The range is not copied to Jira (it will go into the change file in step 8, and the link in step 10). No implementation was done.',
    trouble:
      'If the exact task or parent has not been assigned, save the data for the organizer and do not substitute a random key. Do not mark future checks or the implementation as successful.',
    advanced: null,
    example: {
      label: 'Training prompt for the model',
      i18nPre: 'prompt',
      content:
        'Goal: agree on the limit-credit-amount change without code in the combined training Store example ai-pdlc-learning-stage-4-requirements. Store id sdd-credit-calculator-product-meta is the historical name of the issued package, not a general meta-repo + Store model.\nAmount range: 10,000 to 100,000,000 ₽ inclusive; outside the range, show an error and clear every result that actually exists. In the full example, these are payment, total amount, and overpayment.\nInputs: the attached setup report and issued baseline; use only actual active Changes listed in the report.\nOutput: a link to the planning merge request (Merge Request, MR) in the issued baseline. Do not transfer to code (Apply).',
    },
    examples: [
      {
        label: 'Jira description · replace the placeholders with your links',
        i18nPre: 'template',
        content:
          'Goal: agree on the limit-credit-amount change without implementing code.\nRequirements: <add a link to the change file or MR after pushing the branch in step 10>.\nSetup report: <link to the report>.\nAdd the merge request link here after creating it.',
      },
    ],
    nextUse: { href: '#step-06' },
    why: 'The task links the request and the working version of the requirements. The range is stored in the change file; Jira holds a link to this source and its status.',
  },
];
