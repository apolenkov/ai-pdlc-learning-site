import type { ReferenceGlossaryGroup } from '../types.ts';

export const deliveryPlanning: ReferenceGlossaryGroup = {
  key: 'delivery-planning',
  label: 'Planning and delivery',
  description: 'Work items, timelines, and the transition plan.',
  entries: [
    {
      term: 'Jira key',
      definition: 'A Jira issue key used for unambiguous identification and traceability.',
    },
    {
      term: 'Epic',
      definition: 'A large work item that groups related stories and tasks.',
    },
    {
      term: 'Story',
      definition: 'A process outcome or user value accepted against a verifiable criterion.',
    },
    {
      term: 'Task',
      definition: 'Technical or infrastructure work required to deliver a story or epic.',
    },
    {
      term: 'SP',
      definition:
        'Story points: a relative estimate of complexity. They do not convert to hours or replace calendar estimates.',
    },
  ],
};
