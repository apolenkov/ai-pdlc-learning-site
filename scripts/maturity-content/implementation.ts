import type { StageMap } from './types.ts';

export const stage = {
  number: '04',
  evidence:
    'Check in the branch and merge request: code changes, tests, and the accepted revision.',
  levels: [
    {
      title: 'The change is reviewed manually',
      practice:
        'Before changing code, the developer checks the change against the accepted requirement. They show the product owner or reviewer what was done and what remains.',
      ai: 'AI can explain a section of code or suggest a change draft. The developer reviews each changed file and runs relevant checks.',
      check:
        'The reviewer checks the result against the requirement using a working example and lists any untested cases.',
    },
    {
      title: 'The change passes checks',
      practice:
        'Work in a branch using small commits. The merge request links to the requirement, automated tests run for the change, and a reviewer examines the diff.',
      ai: 'AI prepares a change plan and draft tests from the acceptance criteria. It states what it did not check and where data or a human decision is needed.',
      check:
        'The assigned reviewer checks the diff and test results. Merge is allowed only after the required approval and passing project checks.',
    },
    {
      title: 'The result is traceable',
      practice:
        'The merge request links the requirement, commits, tests, and acceptance decision. Automated checks are required, merge permissions are defined, and the accepted revision is available in Git history.',
      ai: 'AI can prepare the merge request description and a change summary and identify missing criteria. It does not approve or merge the change.',
      check:
        'The responsible person checks the accepted revision against the approved diff and check results, then records the acceptance decision.',
    },
  ],
} satisfies StageMap;
