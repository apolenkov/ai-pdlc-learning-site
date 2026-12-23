import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from './references.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Your route through the course',
    actions: [
      'Finish the preparation: this guide is followed by “Metarepository”.',
      'Then take the stages in order: describe the intent and the plan, and after that the requirements in Git.',
      'Write down the lesson you will start with.',
    ],
    why: 'Each step uses the result of the previous one, so the order matters.',
    result:
      "You know the order of the lessons and where you start. In “With a model” blocks, bring in the model only after you've got the result by hand.",
    links: [],
    trouble:
      'If the order is unclear, open “Stages” in the top menu: it shows the preparation and every stage.',
    advanced: null,
    screenshots: [],
    nextUse: { href: '#step-05' },
  },
  {
    title: "Where we're heading: the meta-repository and rollout",
    actions: [
      'In the diagram, find the product meta-repository, the service repositories and your route for step 5 “Product context”.',
      'Read how the standard expands: training example, one product, portfolio. Each transition has an observable criterion.',
      'Open the full presentation (7 slides) via the link below to see the same diagrams in more detail.',
      'Practice writing up a change is now in <a href="s3-openspec.html">step 3 “Change with OpenSpec”</a>.',
    ],
    why: "A product often has several microservices, and searching for context across them by hand wastes time. The meta-repository gives a single entry point: product scope, language, rules and pinned service versions. Code doesn't change during analysis.<br><br>The “factory” direction is covered in the next step.",
    result:
      'You understand where the route leads: from the combined training Store example to the working two-repository model, with product-meta for context and links and a separate Store product-specs for requirements. The diagram shows the training variant, not a general norm.',
    links: [['Full presentation (7 slides)', '../analytics-process-sdd.html']],
    trouble: `If the diagram feels far from practice, come back to it after step ${courseStepLabel('3')}: the connections become clearer once you’ve made your own change.`,
    advanced: null,
    screenshots: [],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 368" role="img" aria-labelledby="goal-t goal-d"><title id="goal-t">Combined training Store example and rollout path</title><desc id="goal-d">This is the combined training Store example: context and openspec sit together. The working model splits them into the product-meta meta-repository for context and links and a separate Store product-specs for requirements. Code stays in the service repositories. The standard expands from the training example to a pilot and then to a product portfolio.</desc><defs><marker id="goal-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="150" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Training Store example</text><text class="course-figure__small" x="44" y="86">product.yaml · CONTEXT.md · AGENTS.md</text><text class="course-figure__small" x="44" y="110">services.lock.yaml</text><text class="course-figure__small" x="44" y="134">openspec/ — requirements and changes</text><text class="course-figure__small" x="44" y="158">.workspace/ — service snapshot</text></g><path d="M360 99H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#goal-arrow)"/><g><rect x="432" y="24" width="336" height="150" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Service repositories</text><text class="course-figure__small" x="452" y="86">Code, tests, local decisions.</text><text class="course-figure__small" x="452" y="110">Each owner has their own request</text><text class="course-figure__small" x="452" y="134">for merging.</text><text class="course-figure__small" x="452" y="158">Read-only during analysis.</text></g><path d="M768 99H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#goal-arrow)"/><g><rect x="840" y="24" width="336" height="150" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">5 · your route</text><text class="course-figure__small" x="860" y="86">Amount limit in the store</text><text class="course-figure__small" x="860" y="110">requirements with a model.</text><text class="course-figure__small" x="860" y="134">Human approval.</text><text class="course-figure__small" x="860" y="158">Code doesn\'t change during analysis.</text></g><text class="course-figure__title" x="24" y="222">How we scale the standard</text><g><rect x="24" y="240" width="336" height="104" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="272">01 · Training</text><text class="course-figure__small" x="44" y="302">Loan calculator.</text><text class="course-figure__small" x="44" y="326">Route 1–3 → 4–7.</text></g><path d="M360 292H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#goal-arrow)"/><g><rect x="432" y="240" width="336" height="104" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="272">02 · Pilot</text><text class="course-figure__small" x="452" y="302">One product, one service at a time.</text><text class="course-figure__small" x="452" y="326">Transition: the result has been reproduced.</text></g><path d="M768 292H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#goal-arrow)"/><g><rect x="840" y="240" width="336" height="104" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="860" y="272">03 · Portfolio</text><text class="course-figure__small" x="860" y="302">A versioned standard.</text><text class="course-figure__small" x="860" y="326">Transition: a separate decision.</text></g></svg></div><figcaption>This is the combined training Store example: context and openspec/ sit together. In the working model, product-meta holds context and links, and a separate Store product-specs holds requirements and changes. First we reproduce the result on the training example, then test the standard on one product, and only then discuss scaling.</figcaption></figure>',
    },
    nextUse: { href: '#step-06' },
  },
];
