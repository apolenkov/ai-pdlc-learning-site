import type { StageMap } from './types.ts';

export const stage = {
  number: '05',
  title: 'Testing',
  evidence: 'Acceptance criteria, test data, run results, and recorded defects.',
  levels: [
    {
      title: 'Core scenarios are checked',
      practice:
        'Check the expected outcome and at least one important boundary case for each accepted change. Record any defects with reproduction steps.',
      ai: 'AI suggests scenarios from the requirements and helps prepare test data. A reviewer chooses the applicable cases manually.',
      check:
        'The tester confirms the reproduction steps and result against the input revision. List any untested scenarios explicitly.',
      next: 'Link risks and acceptance criteria to a repeatable regression test suite.',
    },
    {
      title: 'Risks are covered by regression tests',
      practice:
        'Scenarios are derived from requirements and risks. Key repeatable checks are automated and run for every change. Defects have a priority and a verified fix.',
      ai: 'AI suggests missing boundary cases and draft automated tests. The team checks expected results and removes tests based on unverified assumptions.',
      check:
        'The responsible tester checks criteria coverage, flaky checks, and regression results for a specific revision.',
      next: 'Agree on sufficient evidence and how to decide about residual risks.',
    },
    {
      title: 'Results support acceptance',
      practice:
        'The test plan covers acceptance criteria and significant risks. Results link to a revision, environment, and data set. The accepting person can see known defects and residual risks.',
      ai: 'AI compares criteria with results and identifies gaps. Its findings remain suggestions until a tester confirms them.',
      check:
        'The designated person reviews the evidence and residual risks and explicitly records whether the change is ready or needs more work.',
      next: 'Pass the quality decision and verified revision identifier to the release stage.',
    },
  ],
} satisfies StageMap;
