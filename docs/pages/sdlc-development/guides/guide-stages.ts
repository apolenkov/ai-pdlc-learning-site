import type { GuideContent, LearnerGuides } from '../../../../scripts/learner-guide-types.ts';
import { accessPreparation } from './content/access-preparation.ts';
import { prerequisites } from './content/prerequisites.ts';
import { guideReferences } from './content/references.ts';
import { stage as stage0 } from './content/stage-0/stage-0.ts';
import { stage as stage0a } from './content/stage-0a/stage-0a.ts';
import { stage as stage1 } from './content/stage-1/stage-1.ts';
import { stage as stage2 } from './content/stage-2/stage-2.ts';
import { stage as stage3 } from './content/stage-3/stage-3.ts';
import { stage as stage3_star } from './content/stage-3-star/stage-3-star.ts';
import { stage as stage4_legacy } from './content/stage-4-legacy/stage-4-legacy.ts';
import { stage as stage4_new } from './content/stage-4-new/stage-4-new.ts';
import { stage as stage4_team } from './content/stage-4-team/stage-4-team.ts';
import { stage as stageArchitecture } from './content/stage-architecture.ts';
import { stage as stagedelivery } from './content/stage-delivery/stage-delivery.ts';
import { stage as stageI1 } from './content/stage-intent/stage-i1.ts';
import { stage as stageI2 } from './content/stage-intent/stage-i2.ts';
import { stage as stageI3 } from './content/stage-intent/stage-i3.ts';
import { stage as stageI4 } from './content/stage-intent/stage-i4.ts';
import { stage as stageObservation } from './content/stage-observation.ts';
import { stage as stageRelease } from './content/stage-release.ts';
import { stage as stagesdd } from './content/stage-sdd/stage-sdd.ts';
import { stage as stageTesting } from './content/stage-testing.ts';

const stages: LearnerGuides = {
  '0': stage0,
  '1': stage1,
  '2': stage2,
  '3': stage3,
  delivery: stagedelivery,
  architecture: stageArchitecture,
  testing: stageTesting,
  release: stageRelease,
  observation: stageObservation,
  '4-new': stage4_new,
  '4-legacy': stage4_legacy,
  sdd: stagesdd,
  '4-team': stage4_team,
  '3-star': stage3_star,
  '0a': stage0a,
  i1: stageI1,
  i2: stageI2,
  i3: stageI3,
  i4: stageI4,
};

/** The whole course text. Only the build and its checks read it: a page carries its own lesson, not this data. */
export const guideContent: GuideContent = {
  stages,
  prerequisites,
  accessPreparation,
  guideReferences,
};
