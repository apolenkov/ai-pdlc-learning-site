import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'openspec-initialized',
    text: 'OpenSpec is initialized in the existing documents repository.',
    answer: {
      expected:
        'A folder with config.yaml, specs and changes in the working copy of steps 1–2 (the training sample already has it): <code>openspec/</code>',
      reason:
        'Requirements and their history stay in one repository. The command creates only folders and settings; you write the documents.',
      otherwise:
        'If the command is not found or another folder is open, stop and send the exact error to the organizer. Do not create the structure by hand.',
      section: 'step-03',
    },
  },
  {
    id: 'change-counts-traceable',
    text: 'A recount of the change files confirms its requirements, scenarios and tasks.',
    answer: {
      expected:
        'Main route: 7 requirements, 23 scenarios and 12 incomplete tasks. From the training sample: the numbers of your own files; its main spec starts with 3 requirements and 6 scenarios.',
      reason: 'The format check does not notice a lost scenario, so only a recount shows it.',
      otherwise:
        'Reread the delta spec and the task list and add what is lost. Do not add empty scenarios just to reach the number.',
      section: 'step-05',
    },
  },
  {
    id: 'spec-removed-after-table',
    text: 'The old specification is deleted only after the traceability table is checked.',
    answer: {
      expected:
        'Each of the eight step 2 scenarios has a row in the table, and only then is the old file gone (the training sample has no such file). README.md links to <code>openspec/changes/add-reset-and-years-term</code>, not to the old file. The table is <code>docs/course/requirements-traceability.md</code>',
      reason:
        'After the deletion the change is the only source: a scenario missing from the table is easy to lose.',
      otherwise:
        'Restore the file from the accepted step 2 branch, finish the table and delete the file again.',
      section: 'step-06',
    },
  },
  {
    id: 'validate-form-review-meaning',
    text: 'The strict format check of the change passes.',
    answer: {
      expected:
        'The command <code>openspec validate add-reset-and-years-term --strict</code> prints <code>Change &#39;add-reset-and-years-term&#39; is valid</code>',
      reason:
        'The check looks at the form only: a change that has lost half of the requirements passes too. People confirm the meaning.',
      otherwise:
        'Read the message: it names the file and the scenario. Usually the scenario lacks a trigger or an outcome: <code>WHEN</code>, <code>THEN</code>',
      section: 'step-07',
    },
  },
  {
    id: 'mr-merged-after-approval',
    text: 'The merge request was merged into the previous personal branch after the latest version was approved under the acceptance rule.',
    answer: {
      expected:
        'The request is marked Merged, its target is your step 2 branch (stage-3-base in the training sample), and the approval is on the latest version.',
      reason: 'Only people can confirm that this is what was asked for and that nothing is lost.',
      otherwise:
        'With no reviewers, leave the request open: acceptance is pending. With a wrong target, fix it before the review. If it is already merged into the wrong branch, stop and ask the organizer; do not force-push.',
      section: 'step-08',
    },
  },
  {
    id: 'handoff-without-implementation',
    text: 'Nothing is implemented: the tasks stay open and the code is unchanged.',
    answer: {
      expected:
        'Every task is still open, the change is not in the archive, and the request has no application code. An open task looks like this: <code>- [ ]</code>',
      reason:
        'An accepted plan is not a working program: a ticked task tells the next person it works.',
      otherwise: 'Clear the ticks and remove the code from the request. Do not archive the change.',
      section: 'step-09',
    },
  },
];
