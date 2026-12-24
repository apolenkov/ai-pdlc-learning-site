import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'When you need an architect',
    why: 'In the training process, a technical review is needed when data, integrations, security or performance change, or when a dispute remains unresolved. How deep the design goes depends on the task. It is not a mandatory second document for every request.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="intro-6-title intro-6-desc" data-narrow="steps"><title id="intro-6-title">When you need an architect</title><desc id="intro-6-desc">It is clear when a technical analysis is needed and how its outcome relates to the requirements.</desc><g><rect x="12" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="24" y="48" class="course-figure__title" style="font-size:18px">Request</text><text x="24" y="78" class="course-figure__small">boundaries</text></g><path d="M295.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="310.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="322.5" y="48" class="course-figure__title" style="font-size:18px">Signs</text><text x="322.5" y="78" class="course-figure__small">risks and disagreement</text></g><path d="M594 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="609" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="621" y="48" class="course-figure__title" style="font-size:18px">Walkthrough</text><text x="621" y="78" class="course-figure__small">decision based on sources</text></g><path d="M892.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="907.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="919.5" y="48" class="course-figure__title" style="font-size:18px">Review</text><text x="919.5" y="78" class="course-figure__small">acceptance by people</text></g></svg><figcaption>It is clear when a technical analysis is needed and how its outcome relates to the requirements.</figcaption></figure>',
    },
    actions: [
      'Check whether the request affects data, integrations with other systems, security or performance.',
      'If participants disagree on a technical decision, bring in the architect: the architect resolves the dispute.',
      "Intent 1 (calculator) has none of the indicators, so explain why design.md is not needed. For Intent 2 (bank limit), name the indicator: the integration with the bank's system.",
    ],
    result:
      'It is clear when a technical analysis is needed and how its outcome relates to the requirements.',
    trouble:
      'If it is unclear whether an architect is needed, check the four criteria from the step and describe the affected dependencies. Discuss a borderline case with the tech lead or architect before the requirements are accepted.',
    advanced: null,
    links: [],
    nextUse: { href: '#step-07' },
  },
];
