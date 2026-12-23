import type { StageMap } from './types.ts';

export const stage = {
  number: '07',
  evidence:
    'Check the pre-release metrics and their source, the post-release measurements, and the decisions about deviations.',
  levels: [
    {
      title: 'The outcome is measured',
      practice:
        'Before release, the team records the target outcome, baseline value or measurement method, data source, review date, and owner.',
      ai: 'A model helps connect the intent to an available data source and prepare a measurement plan, marking unknown values as questions.',
      check:
        'The intent record names the metric, source, method, and review date. The product owner confirms that the measurement reflects the expected outcome.',
    },
    {
      title: 'Post-release changes are detected',
      practice:
        'After release, the team monitors selected metrics and user signals, compares them with the baseline, and records significant deviations.',
      ai: 'A model groups events and metric changes, then produces a summary of deviations and links to source data.',
      check:
        'Each finding includes the period, baseline and current values, source, and released version. A person checks the data and distinguishes facts from assumptions.',
    },
    {
      title: 'Feedback informs the next plan',
      practice:
        'The team records the measured outcome, analysis of deviations, and agreed follow-up action. A new request refers to these observations.',
      ai: 'A model compares the goal, baseline, and new data, briefly describes possible causes, and suggests questions to investigate.',
      check:
        'The record links the change to data sources, findings, and the owner’s decision. A person separately verifies any cause suggested by the model.',
    },
  ],
} satisfies StageMap;
