import type { StageMap } from './types.ts';

export const stage = {
  number: '06',
  evidence:
    'Check the release record with its version and commit, the CI results, and the confirmation that the release works.',
  levels: [
    {
      title: 'The release is reproducible',
      practice:
        'Record the version, verified commit, and target environment for each release. The team can link the published result to a repository change.',
      ai: 'A model drafts a release record from commits and CI data and identifies missing versions and links.',
      check:
        'The record identifies the version, commit, and environment unambiguously. A responsible person checks the links against CI and the actual release.',
    },
    {
      title: 'The result is checked after release',
      practice:
        'After release, the team checks critical user scenarios in the target environment and records success or any detected deviation.',
      ai: 'A model compares the scenario list with check results and prepares a list of unchecked items and findings.',
      check:
        'Each critical scenario has a result, version, and link to its check. A person confirms the release or records what needs fixing.',
    },
    {
      title: 'The release decision is traceable',
      practice:
        'The team records the decision to continue the release or stop it and go back to the previous version, stating the observed reasons and the person responsible.',
      ai: 'A model summarizes CI and post-release check results, highlights deviations from expected behavior, and suggests next steps.',
      check:
        'The decision record names the version, observed signals, chosen action, and its owner. A person confirms the decision and any rollback.',
    },
  ],
} satisfies StageMap;
