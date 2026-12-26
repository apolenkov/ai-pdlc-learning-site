import type {
  GuideContent,
  GuideId,
  LearnerGuide,
} from '../../../../../../scripts/learner-guide-types.ts';
import { escapeHtml, list } from '../common.ts';
import { submissionNotes } from '../glossaries.ts';
import { guideHandoff } from '../handoff.ts';
import { levelChoices } from '../levels/levels.ts';
import { renderPreparation } from '../preparation.ts';
import { readingTime } from '../text/reading-time.ts';
import { checkList, workedAnswer } from './self-check.ts';
import { renderStepToc, steps } from './steps.ts';

const learningGoal = (stage: LearnerGuide, work: string): string =>
  stage.learning?.length
    ? `<section class="lesson-goal" aria-labelledby="lesson-goal-title"><h2 id="lesson-goal-title">What you will learn</h2>${list(stage.learning)}${readingTime(work)}</section>`
    : '';

const entryModeSwitch = (stage: LearnerGuide): string => {
  const entry = stage.steps.find((step) => step.entryMode)?.entryMode;
  return entry
    ? `<div class="mode-switch" data-mode-switch role="group" aria-label="How you entered this step"><span class="mode-switch__label">How you entered this step:</span><button type="button" class="mode-switch__btn" data-mode="a" aria-pressed="true">${entry.a}</button><button type="button" class="mode-switch__btn" data-mode="b" aria-pressed="false">${entry.b}</button></div>`
    : '';
};

const referenceCard = (stage: LearnerGuide, id: GuideId, resources: string): string => {
  const roles = stage.roles?.length ? `<h3>Who does what</h3>${list(stage.roles)}` : '';
  const corporate = id === '0a' ? 'In the team project' : 'Corporate route';
  const workaround = id === '0a' ? 'Independent practice' : 'If access is not ready yet';
  const docs = resources
    ? `<h3>Official documentation</h3><div class="practice-links">${resources}</div>`
    : '';
  return `<details class="card card--wide beginner-extra"><summary>${resources ? 'Roles, constraints, and reference' : 'Roles and constraints'}</summary><div class="beginner-extra__body">${roles}<h3>Constraints</h3><div class="route"><div><strong>${corporate}</strong><span>${stage.corporate ?? ``}</span></div><div class="workaround"><strong>${workaround}</strong><span>${stage.workaround ?? ``}</span></div></div>${docs}</div></details>`;
};

/** What the body adds around the guide content: a supplement block and the hero-rationale flag. */
interface GuideBodyOptions {
  supplement: string;
  rationaleInHero: boolean;
}

export const renderGuideBody = (
  content: GuideContent,
  id: GuideId,
  options: GuideBodyOptions,
): string => {
  const { supplement, rationaleInHero } = options;
  const { stages, guideReferences } = content;
  const stage = stages[id];
  const { archiveNote, implementationHandoff } = guideHandoff(id);
  const resources = (guideReferences[id] ?? [])
    .map(
      ([label, href, kind]) =>
        `<a data-guide-resource="${kind}" href="${href}">${label}&nbsp;→</a>`,
    )
    .join('');
  const submissionNote = submissionNotes[id];
  const work = steps(stage.steps, id, archiveNote);
  const goal = learningGoal(stage, work);
  const modeSwitch = entryModeSwitch(stage);
  return `<div class="lesson-top">${goal}${modeSwitch}${levelChoices[id] ?? ''}${renderPreparation(content, id, { rationaleInHero, supplement })}</div>
    ${renderStepToc(stage.steps, id)}
    <div class="lesson-main">
    <section class="card card--wide" id="work-steps"><h2>Steps</h2>${work}</section>
    <section class="card"><h2 id="lesson-check">Final self-check</h2><p class="lesson-outcome">${escapeHtml(stage.output)}</p>${checkList(stage)}${stage.checkAnswer ? workedAnswer(stage.checkAnswer) : ''}${stage.application ? `<p class="course-application"><strong>Where to apply:</strong> ${stage.application}</p>` : ''}<p class="submission-note">${submissionNote}</p>${id === '3-star' ? '' : implementationHandoff}</section>
    ${id === '3-star' ? implementationHandoff : ''}
    ${referenceCard(stage, id, resources)}
    </div>`;
};
