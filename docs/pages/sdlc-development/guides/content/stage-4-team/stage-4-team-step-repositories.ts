import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Context, Store and code repositories',
    actions: [
      "Compare the two layouts: requirements next to one service's code, and a separate meta-repo, Store and code repositories for the product.",
      'In the working model <code>product-meta</code> stores context, links, and <code>services.lock.yaml</code>; a separate <code>product-specs</code> — requirements and OpenSpec changes. The Store clone is in <code>~/openspec/product-specs</code>. Code repositories contain only a pointer <code>store: product-specs</code> in <code>openspec/config.yaml</code>, without their own <code>specs/</code> and <code>changes/</code>.',
      'Step 5 of the course uses a combined Store example: the repository <code>ai-pdlc-learning-stage-4-requirements</code> contains requirements and course context, but is registered under the name <code>sdd-credit-calculator-product-meta</code>. The historical name Store does not mean that meta-repo and Store are a single repository in the working model. The separate code folder is <code>ai-pdlc-learning-stage-4-code</code>.',
      'Remember four links: Jira ↔ MR; code ↔ full ID of the accepted requirements version (<code>PLANNING_SHA</code>); the meta-repository ↔ pinned code versions in <code>services.lock.yaml</code> (<code>SERVICE_SHA</code>); each requirement heading ↔ a row of the traceability table in Store.',
    ],
    why: 'Store is the working path for shared product requirements: meta-repo holds the context and links, while a separate repository <code>&lt;product&gt;-specs</code> — requirements, service repositories — code. If the metarepository already has <code>openspec/</code>, it can be made a Store with the command <code>openspec store register &lt;path&gt; --yes</code>. Store is a beta feature: its limits and commands are described in <a href="https://openspec.dev/docs/stores">OpenSpec documentation</a>; there is no sync — pull changes before work via <code>git pull</code>, then push the commit and <code>git push</code>.',
    result:
      'You can tell apart the meta-repo context, the Store requirements and the service code, and you can explain how the combined training base differs from the working model.',
    trouble:
      'If the training kit uses the name product-meta, check the actual Store root. Requirements must be in the requirements repository you were given, not in an arbitrary meta-repository. The organizer confirms the root and the name.',
    links: [
      [
        'Here is where the training layout moves: step 3 “Change with OpenSpec” → step 5 “Product context”',
        's3-openspec.html#step-03',
      ],
      ['OpenSpec: Stores', 'https://openspec.dev/docs/stores'],
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 280" role="img" aria-labelledby="repos-t repos-d" data-narrow="cards"><title id="repos-t">One service or a product with a separate Store</title><desc id="repos-d">Left: code and requirements for one service in a single repository. Right: a separate product-meta for context, product-specs for requirements and service repositories for code. Merge requests for requirements, task statuses and archive go to Store; the code merge request goes to the service.</desc><g><rect x="24" y="24" width="560" height="232" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">One service · repo-local</text><text class="course-figure__small" x="44" y="90">product-repo/</text><text class="course-figure__small" x="44" y="120">src/ test/ — code</text><text class="course-figure__small" x="44" y="150">openspec/ — requirements and changes</text><text class="course-figure__small" x="44" y="190">All MRs go to this repository.</text><text class="course-figure__small" x="44" y="220">Archiving happens after the implementation is accepted.</text></g><g><rect x="616" y="24" width="560" height="232" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="636" y="56">Product · meta-repo + Store + code</text><text class="course-figure__small" x="636" y="90">product-meta/ — context, links, services.lock.yaml</text><text class="course-figure__small" x="636" y="120">product-specs/ — openspec/specs/ and changes/</text><text class="course-figure__small" x="636" y="150">service-a/, service-b/ — code and tests</text><text class="course-figure__small" x="636" y="190">Requirements, tasks.md, archive → Store</text><text class="course-figure__small" x="636" y="220">Code → service repository</text></g></svg></div><figcaption>The working model keeps the meta-repo and Store separate. The training base for step 5 is an explicitly combined Store example, not the general norm.</figcaption></figure>',
    },
    nextUse: { href: '#step-04' },
    advanced: null,
    screenshots: [],
  },
];
