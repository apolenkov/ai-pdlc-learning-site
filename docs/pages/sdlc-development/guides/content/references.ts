import type { GuideContent } from '../../../../../scripts/learner-guide-types.ts';
import { stepRefLabel } from '../renderer/common.ts';
import routeSteps from '../route-steps.json' with { type: 'json' };

export const courseStepLabel = (number: string): string => {
  const step = routeSteps.find((entry) => entry.number === number);
  if (!step) throw new Error(`Unknown course step: ${number}`);
  return stepRefLabel(step);
};

type Reference = [string, string, string];

/** The corporate resources page every guide opens with, optionally deep-linked to a section. */
const corporateResources = (section = ''): Reference => [
  'Corporate course resources',
  `../corporate-resources.html${section}`,
  'resources',
];
const CREDIT_LIMIT_INTENT: Reference = [
  'Intent “Amount limit from the bank system”',
  'examples/credit-calculator-intents/intent-2-credit-limit.html',
  'reference',
];
const PRODUCT_HANDOFF: Reference = [
  'Handoff from step 5 “Product context”',
  's4-product.html',
  'reference',
];
// The Kilo section of the corporate page: where the guides send readers for tooling.
const KILO_SECTION = '#kilo-vscode';
const TOOLS_SECTION = '#tools';

/* Step 4 guides point back to step 5 “Product context” with the step name spelled out at build.
 The whole link is one template: each dictionary translates `step {0} · practice` as a phrase, so the
 action is part of the template and never reaches the page as an argument of a `step {0} · {1}` split. */
const PRODUCT_PAGE = 's4-product.html';
const PRACTICE_STEP: Reference = [
  `step ${courseStepLabel('5')} · practice`,
  PRODUCT_PAGE,
  'reference',
];
const NEXT_REQUEST_STEP: Reference = [
  `step ${courseStepLabel('5')} · next request`,
  PRODUCT_PAGE,
  'reference',
];

export const guideReferences: GuideContent['guideReferences'] = {
  '0': [corporateResources(), ['Preparation: Markdown, Git, GitLab', 'p2-git.html', 'reference']],
  '1': [
    corporateResources(),
    [
      'Reference example for step 1 “Requirements in Git” on GitHub',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/b8012b57b8c2030addb367a8434d31f4cf731cca',
      'reference',
    ],
  ],
  '2': [
    corporateResources(),
    [
      'Training sample on GitHub for starting at step 2 “Review and agree”',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/1a9e2a6125dc063d8a0a5ab2a33fee29a7c94f07',
      'reference',
    ],
  ],
  '3': [
    corporateResources(),
    [
      'Training sample on GitHub for starting at step 3 “Change with OpenSpec”',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/17d105dc714948f317ef78804df1eec38f3acf8d',
      'reference',
    ],
  ],
  architecture: [
    corporateResources(),
    [
      'OpenSpec: spec-driven schema and design.md',
      'https://openspec.dev/docs/schemas/spec-driven',
      'reference',
    ],
  ],
  delivery: [corporateResources(KILO_SECTION), PRODUCT_HANDOFF],
  testing: [corporateResources(TOOLS_SECTION), CREDIT_LIMIT_INTENT],
  release: [corporateResources(TOOLS_SECTION), CREDIT_LIMIT_INTENT],
  observation: [corporateResources(TOOLS_SECTION), CREDIT_LIMIT_INTENT],
  '4-team': [corporateResources('#git'), PRACTICE_STEP],
  '4-new': [corporateResources(KILO_SECTION), NEXT_REQUEST_STEP],
  '4-legacy': [corporateResources(KILO_SECTION), NEXT_REQUEST_STEP],
  sdd: [
    corporateResources(),
    [
      'Presentation “Analysis process, SDD and OpenSpec” (7 slides)',
      '../analytics-process-sdd.html',
      'reference',
    ],
  ],
  '3-star': [
    corporateResources(KILO_SECTION),
    [
      'Training sample meta-repository on GitHub',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/5009ed356bc2cfdf240763c7ae78486e15581be8',
      'reference',
    ],
  ],
  '0a': [corporateResources(), ['To the preparation page', 'preparation.html', 'reference']],
};
