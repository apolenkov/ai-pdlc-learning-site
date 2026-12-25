import assert from 'node:assert/strict';

import { nextStep } from '../../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';
import type { LearnerGuides, LearnerStep } from '../../learner-guide-types.ts';
export type { GuideId, LearnerGuides } from '../../learner-guide-types.ts';
export {
  assertVsCodeCloneNames,
  stepDisclosures,
  visibleStepText,
} from './learner-guide-contract-common.ts';
import { semanticCopy } from './learner-guide-contract-common.ts';
import { assertAgentRoutes, assertStepModels } from './learner-guide-contract-stages-agents.ts';
import { assertIntroBlock } from './learner-guide-contract-stages-intro.ts';
import { assertNoManualSha, assertStageOne } from './learner-guide-contract-stages-one.ts';
import { assertEveryGuide } from './learner-guide-contract-stages-shared.ts';
import { assertMrSourceAndBase, assertStageThree } from './learner-guide-contract-stages-three.ts';
import { assertStageTwo } from './learner-guide-contract-stages-two.ts';
import { assertStageFour } from './stages-four/learner-guide-contract-stages-four.ts';

/** The guide ids the course must ship, in the same order as the sorted comparison below. */
const REQUIRED_GUIDE_IDS = [
  '0',
  '0a',
  '1',
  '2',
  '3',
  '3-star',
  '4-legacy',
  '4-new',
  '4-team',
  'architecture',
  'testing',
  'release',
  'observation',
  'delivery',
  'sdd',
  'i1',
  'i2',
  'i3',
  'i4',
].sort();

// The complete teaching draft of step 2 replaces the figure check; assertStageTwo checks its text.
const DRAFT_STEP_INDEX = 2;

/** One step of the continuous blocks 1–2: the draft step names the complete text, the rest carry a figure. */
const assertContinuousStep = (id: '1' | '2', index: number, step: LearnerStep): void => {
  if (id === '2' && index === DRAFT_STEP_INDEX) {
    assert.match(
      step.example?.label ?? '',
      /specification\.md целиком/u,
      'step 2 draft step must use the complete text as its instructional reference',
    );
    return;
  }
  assert.ok(
    step.figure,
    `${id} step ${index + 1}: every step must explain its purpose with a figure`,
  );
};

/** The intro block 0–0a needs a figure, and the route strip must lead 0 → 0a → sdd. */
const assertIntroTransitions = (guides: LearnerGuides): void => {
  for (const id of ['0', '0a'] as const) {
    assert.ok(
      guides[id].steps.some((step) => step.figure),
      `${id}: an introductory block needs a figure`,
    );
  }
  assert.equal(
    nextStep(STEPS, '0')?.id,
    '0a',
    '0: block 0 leads to the Markdown and Git guide, then the SDD and OpenSpec guide, then step 1',
  );
  assert.equal(
    nextStep(STEPS, '0a')?.id,
    'sdd',
    '0a: the Markdown and Git guide leads to the SDD and OpenSpec guide',
  );
};

/** Instructional regression checks, not proof of a human or runtime walkthrough. */
export function assertLearnerGuideContract(source: LearnerGuides): void {
  const guides = structuredClone(source);
  semanticCopy(guides);
  assert.deepEqual(Object.keys(guides).sort(), REQUIRED_GUIDE_IDS);
  assertEveryGuide(guides);
  assertStepModels(guides);
  for (const id of ['1', '2'] as const) {
    for (const [index, step] of guides[id].steps.entries()) assertContinuousStep(id, index, step);
  }
  assertIntroTransitions(guides);
  assertAgentRoutes(guides);
  assertStageOne(guides);
  assertStageTwo(guides);
  assertNoManualSha(guides);
  assertStageThree(guides);
  assertMrSourceAndBase(guides);
  assertStageFour(guides);
  assertIntroBlock(guides);
}
