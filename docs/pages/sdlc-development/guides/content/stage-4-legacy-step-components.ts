import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Split the current state into three components',
    why: 'The calculation, input validation and screen have different requirements. Component names are the same in the change and in the future main spec; the team chooses the breakdown.',
    actions: [
      'Use three components: <code>payment-calculation</code> — payment calculation; <code>input-validation</code> — valid values and errors; <code>calculator-screen</code> — fields, result and page behavior.',
      '<pre class="legacy-repo-tree" tabindex="0"><code>credit-calculator/                        метарепозиторий продукта — общая папка в Git\n├── AGENTS.md                             правила работы для модели\n├── README.md                             что лежит в репозитории и с чего начать\n├── docs/\n│   └── legacy/                           исходные документы; только читать, это источник\n│       ├── tz-2021.docx                  старое ТЗ версии 1.0 (Word)\n│       ├── confluence-page.html          экспорт страницы Confluence\n│       └── observed-2026.md              наблюдения аналитика\n├── intents/                              смысл доработок от владельца продукта; пусто\n└── openspec/\n    ├── config.yaml                       настройки OpenSpec\n    ├── specs/                            главная спецификация; пусто\n    └── changes/                          папки изменений в работе; пусто</code></pre>',
      '<p>Starting state: the base from the organizer, with folders and rules and no requirements or changes. Result <a href="#step-04">step 4 “Ask the model to draft baseline-current-state”</a> — the first change in <code>openspec/changes/</code>:</p><pre class="legacy-repo-tree" tabindex="0"><code>openspec/\n└── changes/\n    └── baseline-current-state/       изменение, которое создаёт ученик\n        ├── proposal.md               зачем изменение и что в него входит\n        ├── tasks.md                  сверка каждого сценария с продуктом\n        └── specs/                    ADDED-требования по компонентам\n            ├── payment-calculation/spec.md\n            ├── input-validation/spec.md\n            └── calculator-screen/spec.md</code></pre>',
      '<code>AGENTS.md</code> — rules for the model; <code>README.md</code> — entry point for people; <code>docs/legacy/</code> — read-only source documents; <code>intents/</code> — future product owner requests; empty for now.',
      '<code>openspec/specs/</code> — main spec; empty for now; <code>openspec/changes/</code> — location of the first change. The model will create <code>baseline-current-state/specs/&lt;компонент&gt;/spec.md</code> inside the changes folder.',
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
