import type { GuideContent, GuideId } from '../../../../../scripts/learner-guide-types.ts';
import { escapeHtml, list } from './common.ts';
import { renderPreparation } from './preparation.ts';
import { submissionNotes } from './glossaries.ts';
import { levelChoices } from './levels.ts';
import { guideHandoff } from './handoff.ts';
import { steps, renderStepToc } from './steps.ts';

export const renderGuideBody = (
  content: GuideContent,
  id: GuideId,
  supplement: string,
  rationaleInHero: boolean,
): string => {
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
  const entry = stage.steps.find((step) => step.entryMode)?.entryMode;
  const modeSwitch = entry
    ? `<div class="mode-switch" data-mode-switch role="group" aria-label="How you entered this step"><span class="mode-switch__label">How you entered this step:</span><button type="button" class="mode-switch__btn" data-mode="a" aria-pressed="true">${entry.a}</button><button type="button" class="mode-switch__btn" data-mode="b" aria-pressed="false">${entry.b}</button></div>`
    : '';
  return `${modeSwitch}${levelChoices[id] ?? ''}<div class="lesson-intro">${renderPreparation(content, id, rationaleInHero, supplement)}${renderStepToc(stage.steps)}</div>
    <section class="card card--wide" id="work-steps"><h2>Steps</h2>${steps(stage.steps, id, archiveNote)}</section>
    <section class="card"><h2 id="lesson-check">Final self-check</h2><p class="lesson-outcome">${escapeHtml(stage.output)}</p><ul class="check">${stage.check.map((item) => `<li data-check="${item.id}">${item.text}</li>`).join('')}</ul>${stage.checkAnswer ? `<details class="beginner-extra beginner-extra--secondary check-answer"><summary>Worked answer</summary><div class="beginner-extra__body">${stage.checkAnswer}</div></details>` : ''}${stage.application ? `<p class="course-application"><strong>Where to apply:</strong> ${stage.application}</p>` : ''}<p class="submission-note">${submissionNote}</p>${id === '3-star' ? '' : implementationHandoff}</section>
    ${id === '3-star' ? implementationHandoff : ''}
    <details class="card card--wide beginner-extra"><summary>${resources ? 'Roles, constraints, and reference' : 'Roles and constraints'}</summary><div class="beginner-extra__body">${(stage.roles?.length ?? 0) ? `<h3>Who does what</h3>${list(stage.roles ?? [])}` : ``}<h3>Constraints</h3><div class="route"><div><strong>${id === '0a' ? 'In the team project' : 'Corporate route'}</strong><span>${stage.corporate ?? ``}</span></div><div class="workaround"><strong>${id === '0a' ? 'Independent practice' : 'If access is not ready yet'}</strong><span>${stage.workaround ?? ``}</span></div></div>${resources ? `<h3>Official documentation</h3><div class="practice-links">${resources}</div>` : ''}</div></details>`;
};
