import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as inputSteps } from './stage-1-step-input.ts';
import { steps as templateSteps } from './stage-1-step-template.ts';
import { steps as branchSteps } from './stage-1-step-branch.ts';
import { steps as ruleSteps } from './stage-1-step-rule.ts';
import { steps as publishSteps } from './stage-1-step-publish.ts';

export const stage: LearnerGuide = {
  corporate:
    'Work in the approved corporate Git system and only with corporate tools: Jira, GitLab, VS Code.',
  workaround:
    'If you lack required access, ask the training organizer. Do not move materials to unapproved services.',
  title: courseNames.guides['1'].title,
  rationale:
    '<p>Problem: requirements lived in Word documents, on Confluence pages, and in task attachments. Confluence has history and version comparison; the difficulty is linking the accepted version of the requirements to specific code and tests and keeping that link current; the course gets to this in steps 5 “Product context” and 7 “Development workshop”. Goal: start with a single specification.md file in your own Git branch. Markdown is plain text that both people and models can read; Git stores versions and shows what changed and why.</p>',
  summary: `Before this: the preparation “${courseNames.guides.metarepo.short}”. Input: Intent 1 from the preparation “Why change the process”. In one manual pass, you will refine the error rule and scenario, see a good Spec, and compare your file with it. Save the result for step 2 “Review and agree”.`,
  tools: ['Git', 'VS Code', 'Jira'],
  roles: [
    "The analyst turns the product owner's Intent into testable requirements using the training template.",
  ],
  steps: [...inputSteps, ...templateSteps, ...branchSteps, ...ruleSteps, ...publishSteps],
  output: `You have seen a good Spec and brought specification.md in line with the training sample: an error rule, five scenarios and no open questions. Your published personal branch is the input to step ${courseStepLabel('2')}.`,
  check: [
    {
      id: 'intent-from-source',
      text: 'A substantive Intent is drafted from the source; the personal task is open and linked to your version of the requirements.',
    },
    {
      id: 'personal-branch',
      text: 'The work is done in your fork and your personal branch for course step 1; the shared main is unchanged.',
    },
    {
      id: 'sections-and-scenarios',
      text: 'The five sections, the error rule, and all five scenarios match the reference example; the four original scenarios are preserved.',
    },
    {
      id: 'resolved-question-removed',
      text: 'The resolved question is removed; the exercise has no open questions.',
    },
    {
      id: 'version-published',
      text: 'The version is saved and published, Source Control is empty, and one link to the branch is saved in Jira.',
    },
  ],
  next: '2',
  learning: [
    'Write down testable behavior from the accepted Intent.',
    'Link the rule to a specific scenario.',
    'Save and share a specific version of the requirements.',
  ],
  application:
    'You can keep requirements in Git on an ongoing basis without a model. Share a link to a specific version and its scenarios with colleagues. Course step 2 adds draft review and approval of edits.',
};
