import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as processSteps } from './stage-0-step-process.ts';
import { steps as rolesSteps } from './stage-0-step-roles.ts';
import { steps as sourcesSteps } from './stage-0-step-sources.ts';
import { steps as intentSteps } from './stage-0-step-intent.ts';
import { steps as lifecycleSteps } from './stage-0-step-lifecycle.ts';
import { steps as architectSteps } from './stage-0-step-architect.ts';
import { steps as levelSteps } from './stage-0-step-level.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['0'].title,
  summary:
    'Problem: a request lost its meaning on the way to development. The goal is a shared process: an Intent, testable requirements and an accepted version in Markdown and Git. Here you will see what changes and why, the roles of people and where analysis fits. You will write an Intent (intent.md) and get ready for requirements. The same context lets you work together with an AI model.',
  output:
    'The Intent of the change and the chosen working level of analysis: the need, scope, success measures and handoff of the result are clear.',
  check: [
    {
      id: 'goal-and-analysis-place',
      text: 'Can you explain the goal of the changes and where analysis fits in the full cycle?',
    },
    {
      id: 'intent-matches-request',
      text: 'Does your Intent match the original request and the confirmed answers?',
    },
    {
      id: 'requirements-from-intent',
      text: 'Is it clear which requirements will come from the Intent and who approves them?',
    },
    {
      id: 'next-step-and-file',
      text: 'Have you named the next course step and the file you will work with?',
    },
  ],
  next: '0a',
  steps: [
    ...processSteps,
    ...rolesSteps,
    ...sourcesSteps,
    ...intentSteps,
    ...lifecycleSteps,
    ...architectSteps,
    ...levelSteps,
  ],
  roles: [
    'Initiator: states the need and confirms that its meaning is recorded correctly.',
    'Decision owner: accepts the Intent and the expected outcome. In our example, this is the product owner.',
    'Analyst: clarifies the need, writes testable requirements, and links them to their sources.',
    'Tech lead — comments on feasibility and design.md; only the product owner gives approval.',
    'Architect: writes design.md (ADR) and leaves a comment when a trigger applies (data, integrations, security, performance) or when there is a dispute.',
    'Model: helps draft and review documents; people own the decisions.',
  ],
  corporate: 'The course materials are available in the browser.',
  workaround: 'A browser is enough to read the diagram.',
  learning: [
    'Explain the goal of the process change and the responsibilities of people.',
    'Draft the Intent from the request, separating answers from assumptions.',
    'Choose a working level of analysis and pass its result on.',
  ],
  application: `Use the Intent when clarifying a real request: show the initiator the problem, the expected outcome and the open questions. In step ${courseStepLabel('1')}, turn the accepted Intent into verifiable requirements.`,
};
