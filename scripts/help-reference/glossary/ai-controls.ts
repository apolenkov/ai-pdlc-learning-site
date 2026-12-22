import type { ReferenceGlossaryGroup } from '../types.ts';

export const aiControls: ReferenceGlossaryGroup = {
  key: 'ai-controls',
  label: 'AI environment and controls',
  description: 'Authority, security, models, and quality evaluation.',
  entries: [
    {
      term: 'Guardrails',
      definition:
        'Technical and organizational constraints that keep AI work within permitted boundaries.',
    },
    {
      term: 'Fallback plan',
      definition:
        'Switching to another model, tool, or manual process when the primary option fails.',
    },
    {
      term: 'Logging',
      definition:
        'Recording prompts, responses, changes, and actions for oversight and later investigation.',
    },
    {
      term: 'Audit trail',
      definition: 'A complete, verifiable history of actions, decisions, and changes.',
    },
    {
      term: 'Rollback',
      definition: 'Restoring the previous working state after an unsuccessful or risky change.',
    },
    {
      term: 'Human approval',
      definition:
        'Required approval from a responsible person before an important or risky action is carried out.',
    },
    {
      term: 'Tool use',
      definition: "A model's ability to use authorized tools and an API for bounded actions.",
    },
    {
      term: 'Kimi K3.1 Pro',
      definition:
        'An open-weight model from Moonshot AI. On-prem deployment requires a high-performance GPU cluster and a separate assessment of quality, cost, and security.',
    },
    {
      term: 'GPT-6.2 Sol and GPT-6.3 Astra',
      definition:
        'OpenAI cloud models. Sol suits everyday work, while Astra suits complex tasks. Reasoning effort is a separate setting. Versions are as of 22 December 2026.',
    },
    {
      term: 'Reasoning effort',
      definition:
        'A setting that controls how deeply a model reasons. A higher setting may improve quality on complex tasks, but usually increases time and cost.',
    },
    {
      term: 'Open-weight',
      definition:
        'A model whose weights may be deployed in your own environment under its license. This does not mean deployment will be inexpensive or straightforward.',
    },
    {
      term: 'GPU cluster',
      definition:
        'A group of high-performance accelerators and servers that run a large AI model together.',
    },
    {
      term: 'MoE',
      definition:
        "Mixture of Experts: an architecture that activates only part of a model's parameters for each request.",
    },
    {
      term: 'AI quality evaluation',
      definition:
        'A repeatable set of checks on representative organizational tasks, used to compare model quality, risk, time, and cost.',
    },
    {
      term: 'AI maturity',
      definition:
        'How effectively an organization manages AI use cases, from unmanaged use to scalable agents with risk controls.',
    },
  ],
};
