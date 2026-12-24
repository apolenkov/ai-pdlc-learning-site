import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'skill-prepared-pair',
    text: 'The preparation skill left a clean pair of folders: requirements and code.',
    answer: {
      expected:
        'The report of your run says that the requirements and code working copies are clean, with no changes. It also shows the issued base branch and version, the planning and service versions from your card, the list of active changes, <code>root.source = declared</code> and two lines <code>bootstrap: PASS</code>',
      reason:
        'Everything you recount later starts from these folders, and a sample on the page proves nothing about your machine.',
      otherwise:
        'Leave the folders and branches as they are. Send the organizer the report, the first failed command and its exit code, and do not finish the setup by hand.',
      section: 'step-03',
    },
  },
  {
    id: 'discussion-confirmed-fields',
    text: 'You confirmed the result fields and the expectations to be replaced.',
    answer: {
      expected:
        'Full example: payment, total amount and overpayment; two expectations for 101 ₽ become 10,001 ₽ / 0% / 2 months: payment 5,001 ₽, total 10,001 ₽, overpayment 0 ₽. Short route: only the fields and expectations that exist in your files.',
      reason:
        'Without your confirmation there is no decision, and the model may invent a field or an expectation.',
      otherwise:
        'A total of 10,002 ₽ means the rounded payment was multiplied by the term. Return the model to the discussion and name the files it has to check.',
      section: 'step-06',
    },
  },
  {
    id: 'scenarios-recounted',
    text: 'The final scenarios are recounted from the files.',
    answer: {
      expected:
        'The total is unchanged + replaced + new scenarios, each replacement counted once. Unfinished tasks are counted separately, for every active change.',
      reason:
        'One change can repeat a whole requirement block, so a simple sum counts scenarios twice.',
      otherwise:
        'Do not add scenarios or tasks to reach the number of the example. Return a specific comment to the model and recount from the files.',
      section: 'step-09',
    },
  },
  {
    id: 'independent-review',
    text: 'A new task without the draft history checked the files before people did.',
    answer: {
      expected:
        'Each comment names a file and a line and is either fixed or rejected with a reason. The review task itself edited nothing.',
      reason:
        'The task that wrote the draft repeats its own reasoning and can miss the same gap twice.',
      otherwise:
        'Open a new Kilo task in the same requirements folder and send the review message. Pass open questions to the product owner.',
      section: 'step-09',
    },
  },
  {
    id: 'mr-merged-after-approval',
    text: 'The latest version was approved and merged into the issued base branch.',
    answer: {
      expected:
        'The request in your fork is marked Merged, its target is your <code>IMPORT_BASE_BRANCH</code>, not main. The product owner approval and the comments of the analyst, the tech lead and the architect are on the latest version.',
      reason:
        'A review by a model does not replace people, and an approval covers only the text they have read.',
      otherwise:
        'Without reviewers leave the request open: acceptance is pending. After new commits ask for approval again. With a wrong target, stop and ask the organizer; do not force-push.',
      section: 'step-10',
    },
  },
  {
    id: 'handoff-without-transfer',
    text: 'The change is handed over without implementation: the code is unchanged and .workspace stays read-only.',
    answer: {
      expected:
        'The developer has one message with five fields: store name, requirements folder path, planning version, service version and the list of active changes. Tasks stay open; nothing is archived or synced.',
      reason: 'Code is changed only later, in the development stage, after a separate permission.',
      otherwise:
        'Stop the handoff and fix it by hand: take the code and the copies from .workspace out of the request. Do not archive the change and do not force-push.',
      section: 'step-10',
    },
  },
];
