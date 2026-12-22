import type { ReferenceGlossaryGroup } from '../types.ts';

export const aiFoundations: ReferenceGlossaryGroup = {
  key: 'ai-foundations',
  label: 'AI foundations',
  description: 'Models, prompts, and basic interaction patterns.',
  entries: [
    {
      term: 'AI',
      definition:
        'Artificial intelligence. In this course, tools that help prepare and check work.',
    },
    {
      term: 'LLM',
      definition:
        'Large language model: a system that understands and generates text. It can, for example, help structure requirements or perform an initial review.',
    },
    {
      term: 'ChatGPT',
      definition: 'A user-facing service for working with language models through conversation.',
    },
    {
      term: 'On-prem',
      definition:
        "Deploying the model and infrastructure within an organization's own protected environment.",
    },
    {
      term: 'Cloud model',
      definition:
        'A model available as an external cloud service over the internet or through an enterprise gateway.',
    },
    {
      term: 'Prompt',
      definition: 'An instruction or request that a user gives to a model.',
    },
    {
      term: 'Prompt template',
      definition: 'An agreed prompt template for producing repeatable results.',
    },
    {
      term: 'Retrieval-augmented generation (RAG)',
      definition:
        'An approach in which a model grounds its answer in selected internal documents and repositories.',
    },
    {
      term: 'Skill',
      definition: 'A prepared instruction for a model.',
    },
    {
      term: 'Kilo Code',
      definition: 'A VS Code extension for working with a model.',
    },
  ],
};
