import { courseStepLabel } from './references.ts';
import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Timeline: three stages, four merge requests',
    actions: [
      'Follow the three stages: planning, implementation and archive. Implementation contains two MRs: code in the service repository and confirmed task statuses in Store. There are four merge requests in total, including planning and archive.',
      "In the training route, the planning merge request goes into the assigned base branch of the requirements fork. After implementation, two merge requests go into the forks' main branches: the code and tests go into the code fork, and the accepted change with the tasks.md statuses goes into the requirements fork. After both are merged, a separate archive MR goes into main of the requirements fork.",
      `Open the practice <a href="s4-product.html">step ${courseStepLabel('5')}</a> and complete it; implementation and archive are described in <a href="d1-delivery.html#step-06">development workshop</a>.`,
    ],
    why: 'Requirements are accepted before code. Code and confirmed task statuses are saved in different repositories, so there are two MRs, not one. Archive runs after both results are merged. Full version numbers and the traceability table keep everything linked.',
    result:
      'You can see four MRs across three stages and can name the repository and target branch of each one.',
    trouble:
      'If the MR order gets confusing, follow the rule: requirements come before code, and the archive comes after the code and the confirmed task statuses are merged.',
    links: [
      ['Step 5 “Product context”: practice', 's4-product.html'],
      [
        `Step ${courseStepLabel('7')}: the end-to-end cycle after step ${courseStepLabel('5')}`,
        'd1-delivery.html',
      ],
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 260" role="img" aria-labelledby="time-t time-d" data-narrow="steps"><title id="time-t">Three stages, four merge requests for one change</title><desc id="time-d">The first MR is planning in Store. The second and third are code for the service and task statuses for Store. After both are merged, the fourth MR moves the archive into Store\'s main.</desc><defs><marker id="time-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="368" height="190" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">1. Planning · one MR</text><text class="course-figure__small" x="44" y="90">Requirements → provided Store base</text><text class="course-figure__small" x="44" y="124">Change limit-credit-amount</text><text class="course-figure__small" x="44" y="158">Human approval and comments</text></g><path d="M392 119H416" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#time-arrow)"/><g><rect x="416" y="24" width="368" height="190" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="436" y="56">2. Implementation · two MRs</text><text class="course-figure__small" x="436" y="90">Code and tests → main of the service fork</text><text class="course-figure__small" x="436" y="124">tasks.md → main of the requirements fork</text><text class="course-figure__small" x="436" y="158">Both merged after review</text></g><path d="M784 119H808" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#time-arrow)"/><g><rect x="808" y="24" width="368" height="190" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="828" y="56">3. Archive · one MR</text><text class="course-figure__small" x="828" y="90">Archive → main of the requirements fork</text><text class="course-figure__small" x="828" y="124">Updating the main Spec</text><text class="course-figure__small" x="828" y="158">The analyst checks the result</text></g></svg></div><table class="course-figure__table" tabindex="0"><caption>Who leads each stage of the limit-credit-amount change</caption><thead><tr><th scope="col">Request</th><th scope="col">Where to</th><th scope="col">Where in the course</th><th scope="col">Who leads and reviews</th></tr></thead><tbody><tr><th scope="row">Planning</th><td>Store → assigned base branch</td><td>Step 5</td><td>The analyst prepares the MR; the product owner approves; the analyst and the tech lead comment; the architect joins when triggers apply or in a dispute</td></tr><tr><th scope="row">Code and tests</th><td>main of the service fork</td><td>Workshop</td><td>The developer writes the code. The reviewer and CI check it. The analyst confirms the scenarios and the tech lead accepts the MR</td></tr><tr><th scope="row">Task statuses</th><td>main of the requirements fork</td><td>Workshop</td><td>The developer saves only confirmed tasks.md statuses; the analyst checks the scenarios; the tech lead accepts the MR</td></tr><tr><th scope="row">Archive</th><td>main of the requirements fork</td><td>Workshop</td><td>The developer runs archive; the analyst checks the main spec; the tech lead accepts the MR</td></tr></tbody></table><figcaption>Three stages do not mean three MRs. The workshop has four merge requests: planning, code, task statuses and archive.</figcaption></figure>',
    },
    nextUse: { href: 's4-product.html', label: 'Product context' },
    advanced: null,
    screenshots: [],
  },
];
