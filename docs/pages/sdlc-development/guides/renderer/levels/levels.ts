import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { stepAnchor } from '../common.ts';
import type { StepLevel } from './level-types.ts';
import { levels0 } from './levels0.ts';
import { levels0a } from './levels0a.ts';
import { levels1 } from './levels1.ts';

const stepLevelsByGuide: Record<string, Record<string, StepLevel>> = {
  '0a': levels0a,
  '0': levels0,
  '1': levels1,
};
const NOVICE_PATH_HINT = 'Go in order and expand “If this is your first time”.';

/** The copy of the "I already know" card: its name, hint and links to the steps worth keeping. */
interface LevelCardCopy {
  knownTitle: string;
  knownText: string;
  knownLinks: [string, string][];
}

const levelCard = ({ knownTitle, knownText, knownLinks }: LevelCardCopy): string =>
  `<section class="level-choice" id="level-choice" aria-labelledby="level-choice-title"><h2 id="level-choice-title">Choose how to work through the steps</h2><div class="level-choice__options"><details name="guide-level"><summary>I'm new to Git</summary><p>${NOVICE_PATH_HINT}</p><p class="level-choice__links"><a href="#course-prereq">Before you start ↓</a></p></details><details name="guide-level"><summary>${knownTitle}</summary><p>${knownText}</p><p class="level-choice__links">${knownLinks.map(([href, label]) => `<a href="#${href}">${label}</a>`).join('')}</p></details></div></section>`;
export const levelChoices: Record<string, string> = {
  '0a': levelCard({
    knownTitle: 'I already know Git and Markdown',
    knownText:
      "Expand “If you already know this”. You still need steps 1–7: they build main with intent.md. What's new for you:",
    knownLinks: [
      ['step-01', 'intent.md (step 1) →'],
      ['step-06', 'branch for another boundary (step 6, needed for step 7) →'],
      ['step-08', 'GitLab and Merge Request (steps 8–14) →'],
    ],
  }),
  '0': levelCard({
    knownTitle: 'I already know the development lifecycle and the analysis roles',
    knownText:
      'Expand “If you already know this”. If you are reviewing someone else’s Intent, expand “If you are reviewing someone else’s Intent” at step 4. New for you:',
    knownLinks: [
      ['step-04', 'change Intent (step 4) →'],
      ['step-05', 'change folder and approval (step 5) →'],
      ['step-07', 'choosing the next course step (step 7) →'],
    ],
  }),
  '1': levelCard({
    knownTitle: 'I already know what an Intent and a Spec are',
    knownText:
      'Expand “If you already know this”. Step 1 is still required: it is the input for step 1 “Requirements in Git”. New for you:',
    knownLinks: [
      ['step-02', 'Spec template (step 2) →'],
      ['step-03', 'fork and personal branch (step 3) →'],
      ['step-05', 'compare with the example and push (step 5) →'],
    ],
  }),
};
export const renderLevels = (item: LearnerStep, index: number, id: string): string => {
  const level = stepLevelsByGuide[id]?.[stepAnchor(item, index)];
  if (!level) return '';
  return `<details name="level-${index + 1}" class="beginner-extra beginner-extra--secondary step-level step-level--novice"><summary>If this is your first time</summary><div class="beginner-extra__body">${level.novice}</div></details><details name="level-${index + 1}" class="beginner-extra beginner-extra--secondary step-level step-level--known"><summary>If you already know this</summary><div class="beginner-extra__body">${level.known}</div></details>${level.reviewer ? `<details name="level-${index + 1}" class="beginner-extra beginner-extra--secondary step-level step-level--reviewer"><summary>If you are reviewing someone else's Intent</summary><div class="beginner-extra__body">${level.reviewer}</div></details>` : ''}`;
};
