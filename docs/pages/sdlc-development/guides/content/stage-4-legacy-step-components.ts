import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Split the current state into three components',
    why: 'The calculation, input validation and screen have different requirements. Component names are the same in the change and in the future main spec; the team chooses the breakdown.',
    actions: [
      'Use three components: <code>payment-calculation</code> — payment calculation; <code>input-validation</code> — valid values and errors; <code>calculator-screen</code> — fields, result and page behavior.',
      '<pre class="legacy-repo-tree" tabindex="0"><code>credit-calculator/                        product metarepository — a shared Git folder\n├── AGENTS.md                             working rules for the model\n├── README.md                             what the repository holds and where to start\n├── docs/\n│   └── legacy/                           original documents; read only, they are the source\n│       ├── tz-2021.docx                  old specification, version 1.0 (Word)\n│       ├── confluence-page.html          Confluence page export\n│       └── observed-2026.md              observations of the analyst\n├── intents/                              intent of changes from the product owner; empty\n└── openspec/\n    ├── config.yaml                       OpenSpec settings\n    ├── specs/                            main specification; empty\n    └── changes/                          folders of changes in progress; empty</code></pre>',
      '<p>Starting state: the base from the organizer, with folders and rules and no requirements or changes. Result <a href="#step-04">step 4 “Ask the model to draft baseline-current-state”</a> — the first change in <code>openspec/changes/</code>:</p><pre class="legacy-repo-tree" tabindex="0"><code>openspec/\n└── changes/\n    └── baseline-current-state/       the change the learner creates\n        ├── proposal.md               why the change is needed and what it covers\n        ├── tasks.md                  check of every scenario against the product\n        └── specs/                    ADDED requirements by component\n            ├── payment-calculation/spec.md\n            ├── input-validation/spec.md\n            └── calculator-screen/spec.md</code></pre>',
      '<code>AGENTS.md</code> — rules for the model; <code>README.md</code> — entry point for people; <code>docs/legacy/</code> — read-only source documents; <code>intents/</code> — future product owner requests; empty for now.',
      '<code>openspec/specs/</code> — main spec; empty for now; <code>openspec/changes/</code> — location of the first change. The model will create <code>baseline-current-state/specs/&lt;component&gt;/spec.md</code> inside the changes folder.',
    ],
    links: [],
    result:
      'You can assign each requirement to a component and show where the sources, the change, and the future main spec live.',
    trouble:
      'If a requirement fits two components, choose one place and add a reference if needed. Do not create files in openspec/specs/ yet: OpenSpec will create them after archiving.',
    advanced: null,
    nextUse: { href: '#step-04' },
  },
];
