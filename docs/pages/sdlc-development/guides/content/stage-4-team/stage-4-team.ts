import type { LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { courseStepLabel } from '../references.ts';
import { check } from './stage-4-team-check.ts';
import { steps as goalSteps } from './stage-4-team-step-goal.ts';
import { steps as repositoriesSteps } from './stage-4-team-step-repositories.ts';
import { steps as setupSteps } from './stage-4-team-step-setup.ts';
import { steps as teamDaySteps } from './stage-4-team-step-team-day.ts';
import { steps as timelineSteps } from './stage-4-team-step-timeline.ts';

export const stage: LearnerGuide = {
  corporate:
    "Work in an approved corporate Git system. This page describes the target picture and setup, so you don't need Git or OpenSpec CLI here.",
  workaround:
    'If your GitLab permissions or settings differ from those described, check with the tech lead and keep the rule in the Merge Request (MR) template: product owner approval plus comments from the analyst and the tech lead. Do not promise the team checks that the platform does not perform.',
  title: courseNames.guides['4-team'].title,
  summary: `Before this: step ${courseStepLabel('3')}. Here you will see why step 5 “Product context” is needed and who is responsible for what on the team. You will also see how the product repositories are organized, and how to set them up. Next: step ${courseStepLabel('5')}.`,
  rationale:
    '<p>Step 5 “Product context” is the course goal. To understand why it matters, look at the whole product team: the product owner, analyst, tech lead, architect, developer, and model. Everyone works with one metarepository instead of second-hand summaries.</p>',
  tools: [],
  roles: [
    'The product owner approves the idea and the requirements change.',
    'The analyst drives the change.',
    'The tech lead checks feasibility, accepts the code and merges as Maintainer.',
    'The architect joins when data, integrations, security or performance require it, or in a dispute, and writes design.md (ADR). One architect may work on several products.',
    'The developer receives the accepted change.',
    'The model does not give approvals.',
  ],
  steps: [...goalSteps, ...teamDaySteps, ...repositoriesSteps, ...setupSteps, ...timelineSteps],
  output:
    'Target picture for step 5 of the course: roles, repository layout, permissions, the merge request template, and the three stages and four merge requests of one change.',
  check,
  learning: [
    'Explain why step 5 “Product context” is needed.',
    'Name the team roles and their approvals.',
    'Choose a repository layout and name what the tech lead configures.',
  ],
  application: `Use the target picture to discuss roles, permissions and MR order with the team before the first change. Next: step ${courseStepLabel('5')}.`,
};
