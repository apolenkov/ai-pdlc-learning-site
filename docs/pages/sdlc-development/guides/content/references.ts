import type { GuideContent } from '../../../../../scripts/learner-guide-types.ts';
import { stepRefLabel } from '../renderer/common.ts';
import routeSteps from '../route-steps.json' with { type: 'json' };

export const courseStepLabel = (number: string): string => {
  const step = routeSteps.find((entry) => entry.number === number);
  if (!step) throw new Error(`Unknown course step: ${number}`);
  return stepRefLabel(step);
};

export const guideReferences: GuideContent['guideReferences'] = {
  '0': [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    ['Preparation: Markdown, Git, GitLab', 'p2-git.html', 'reference'],
  ],
  '1': [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    [
      'Reference example for step 1 “Requirements in Git” on GitHub',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/b8012b57b8c2030addb367a8434d31f4cf731cca',
      'reference',
    ],
  ],
  '2': [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    [
      'Training sample on GitHub for starting at step 2 “Review and agree”',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/1a9e2a6125dc063d8a0a5ab2a33fee29a7c94f07',
      'reference',
    ],
  ],
  '3': [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    [
      'Training sample on GitHub for starting at step 3 “Change with OpenSpec”',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/17d105dc714948f317ef78804df1eec38f3acf8d',
      'reference',
    ],
  ],
  architecture: [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    [
      'OpenSpec: spec-driven schema and design.md',
      'https://openspec.dev/docs/schemas/spec-driven',
      'reference',
    ],
  ],
  delivery: [
    ['Corporate course resources', '../corporate-resources.html#kilo-vscode', 'resources'],
    ['Handoff from step 5 “Product context”', 's4-product.html', 'reference'],
  ],
  testing: [
    ['Corporate course resources', '../corporate-resources.html#tools', 'resources'],
    [
      'Intent “Amount limit from the bank system”',
      'examples/credit-calculator-intents/intent-2-credit-limit.html',
      'reference',
    ],
  ],
  release: [
    ['Corporate course resources', '../corporate-resources.html#tools', 'resources'],
    [
      'Intent “Amount limit from the bank system”',
      'examples/credit-calculator-intents/intent-2-credit-limit.html',
      'reference',
    ],
  ],
  observation: [
    ['Corporate course resources', '../corporate-resources.html#tools', 'resources'],
    [
      'Intent “Amount limit from the bank system”',
      'examples/credit-calculator-intents/intent-2-credit-limit.html',
      'reference',
    ],
  ],
  '4-team': [
    ['Corporate course resources', '../corporate-resources.html#git', 'resources'],
    [`step ${courseStepLabel('5')} · practice`, 's4-product.html', 'reference'],
  ],
  '4-new': [
    ['Corporate course resources', '../corporate-resources.html#kilo-vscode', 'resources'],
    [`step ${courseStepLabel('5')} · next request`, 's4-product.html', 'reference'],
  ],
  '4-legacy': [
    ['Corporate course resources', '../corporate-resources.html#kilo-vscode', 'resources'],
    [`step ${courseStepLabel('5')} · next request`, 's4-product.html', 'reference'],
  ],
  sdd: [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    [
      'Presentation “Analysis process, SDD and OpenSpec” (7 slides)',
      '../analytics-process-sdd.html',
      'reference',
    ],
  ],
  '3-star': [
    ['Corporate course resources', '../corporate-resources.html#kilo-vscode', 'resources'],
    [
      'Training sample meta-repository on GitHub',
      'https://github.com/apolenkov/ai-pdlc-learning-site/tree/5009ed356bc2cfdf240763c7ae78486e15581be8',
      'reference',
    ],
  ],
  '0a': [
    ['Corporate course resources', '../corporate-resources.html', 'resources'],
    ['To the preparation page', 'preparation.html', 'reference'],
  ],
};
