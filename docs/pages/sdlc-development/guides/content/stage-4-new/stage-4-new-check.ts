import type { LearnerCheck } from '../../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'repository-files-present',
    text: 'The environment for the model is saved in your branch.',
    answer: {
      expected:
        'A separate commit holds openspec/config.yaml, README.md approved by the product owner, CONTEXT.md, AGENTS.md approved by the tech lead and the template: <code>intents/intent-template.md</code>',
      reason: 'The context and the rules keep the model from inventing the product.',
      otherwise:
        'If openspec/config.yaml is missing, run the openspec init command from the “Environment with the model” step again. For any other missing file, give the model the environment prompt again, and have the owner of the file read it before the commit.',
      section: 'step-03',
    },
  },
  {
    id: 'requirements-backed',
    text: 'Every added requirement has a source in the intent or in a product owner answer.',
    answer: {
      expected:
        'Each ADDED requirement and scenario leads to a line of the intent or of the answers in proposal.md, for example 120,000 ₽ at 0% for 12 months gives 10,000 ₽. There are no amount or term limits yet.',
      reason:
        'The product does not exist yet, so there is nothing to observe: a requirement without a source is a guess.',
      otherwise:
        'Ask the product owner, or leave an open question in proposal.md. Do not take numbers from another calculator.',
      section: 'step-04',
    },
  },
  {
    id: 'tasks-open-no-code',
    text: 'The implementation tasks are open and there is no code.',
    answer: {
      expected:
        'Every task in tasks.md is unticked, the change has no code, and openspec/specs/ has no hand-made main specification. An open task looks like this: <code>- [ ]</code>',
      reason:
        'The accepted change is a plan: a ticked task tells the next person that it already works.',
      otherwise:
        'Clear the ticks and remove the code or the hand-made specification from your branch before the request.',
      section: 'step-04',
    },
  },
  {
    id: 'independent-review',
    text: 'A new Kilo task without history reviewed the first change.',
    answer: {
      expected:
        'The findings name a file and a line, the review edited nothing, and the fixes were made in the original task and reviewed again.',
      reason:
        'The task that wrote the change keeps its own reasoning and can pass over a missing source.',
      otherwise:
        'Open a new task in the same working copy and give it the review prompt. If it edited files, check those edits separately and repeat the review read-only.',
      section: 'step-05',
    },
  },
  {
    id: 'approval-current-version',
    text: 'The product owner approval and both comments are on the latest version.',
    answer: {
      expected:
        'The request from your stage-4-new branch into main of your fork is marked Merged. The product owner approved and the analyst and tech lead commented on its latest commit; no architect is needed, as there are no triggers.',
      reason:
        'An approval covers only the text the person has read, and a model review does not replace it.',
      otherwise:
        'After edits click Re-request review and call the others again. Without the product owner approval leave the request open.',
      section: 'step-05',
    },
  },
  {
    id: 'main-spec-after-archive',
    text: 'I can explain why there is no main specification yet.',
    answer: {
      expected:
        'OpenSpec creates it when the developer has implemented the change and archived it; nobody writes it by hand: <code>openspec/specs/credit-calculator/spec.md</code>',
      reason:
        'The main specification describes what the product does, and the product does not do it yet.',
      otherwise:
        'If the file is already in your branch, take it out of the request and keep the requirements in the change folder.',
      section: 'step-01',
    },
  },
];
