import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'People verify',
    why: 'Green tests alone do not prove acceptance. The developer reviews the diff and the tests; the analyst confirms the observable behavior of each final scenario.',
    actions: [
      'Developer — review the diff and run <code>npm run check</code> in the code folder. Save the actual output for the final SHA.',
      'Analyst — after <code>npm run dev</code> check the scenarios in the browser according to <code>tasks.md</code> of the accepted change: the included boundaries <strong>10 000 / 100 000 000 ₽</strong>, <strong>9 999 / 100 000 001 ₽</strong> out of range, clearing to “—” on an error after a success, and recovery after the correction. Take the expected payment and totals verbatim from your tasks.md; check inherited scenarios with the replacements taken into account, without a fixed number of scenarios.',
      "Together — map each final scenario to a test or a manual check. The number of automated tests does not equal the number of scenarios; green tests and all checkmarks alone do not prove acceptance. Tasks are checked off only after verification. The quality engineer (QA) makes the testing decision. The model does not give approval; a review by the model does not replace the developer's review.",
      'Developer — prepare an MR for <a href="https://github.com/apolenkov/ai-pdlc-learning-site/blob/69a6f7ac94cfc84ed04eac8072e5bf4cff2fc8e2/.gitlab/merge_request_templates/default.md">the code repository template</a>: the change, the planning SHA, the source and final service SHA; files and linked tasks; code, store, and in-browser scenario checks, and the planning check; review results for requirements and tasks, code, and scenarios; the allowed scope. If the store check was not run, state this explicitly.',
    ],
    result:
      'The developer has confirmed the code and checks, and the analyst has confirmed the scenarios; every completion status in tasks.md has evidence.',
    trouble:
      'If a scenario is not confirmed, together leave the task open, state the reason and return it to the original implementation task. The merge waits for human confirmation.',
    links: [],
    advanced: null,
    example: {
      label: 'Learning example · evidence sheet for the request (numbers and events are fictional)',
      i18nPre: 'template',
      content:
        'Learning example: the numbers, SHA values, and events are fictional.\nCode request: branch course/example/stage-4-demo → course/example/stage-4-code-base of the code fork.\nLink to the request: published in the description (learning).\nPlanning: PLANNING_SHA a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4.\nService: SERVICE_SHA 0f1e2d3c4b5a69788796a5b4c2d1e0f9a8b7c6d5 → final 9f8e7d6c5b4a39281706f5e4d3c2b1a0f9e8d7c6.\nFiles: src/example.ts, tests/example.test.ts (learning).\nChecks: npm run check — successful; scenario 42 ₽ — manual (learning).\nReview: the developer confirmed the code and checks; the analyst — the scenarios; QA — the testing decision.\nNot checked: an external service failure (learning entry).',
    },
    nextUse: { href: '#step-06' },
  },
];
