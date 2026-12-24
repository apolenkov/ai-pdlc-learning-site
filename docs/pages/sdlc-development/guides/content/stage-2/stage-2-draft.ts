import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { steps as checkSteps } from './stage-2-draft-step-check.ts';
import { steps as openSteps } from './stage-2-draft-step-open.ts';

export const steps: LearnerStep[] = [...openSteps, ...checkSteps];
