import type { StageMap } from './types.ts';

export const stage = {
  number: '02',
  evidence: 'Start with the nearest level that is not met in full.',
  levels: [
    {
      title: 'Requirements handoff',
      practice: 'A consistent template and a clear outcome for development.',
      ai: 'A model finds gaps and drafts questions.',
    },
    {
      title: 'Cross review',
      practice: 'Another specialist reviews the requirements, and decisions are recorded.',
      ai: 'A model checks the requirements before people do.',
    },
    {
      title: 'Single source and SDD',
      practice: 'Specifications in Git with an owner and versions.',
      ai: 'A model proposes changes, and a person approves them.',
    },
  ],
} satisfies StageMap;
