import type { GuideContent, GuideId } from '../../../../../scripts/learner-guide-types.ts';
import { countOf, list } from './common.ts';
import { hasLevels } from './levels.ts';
import { beginnerGlossaries } from './glossaries.ts';
import { workspaceMap } from './workspace.ts';

export const renderPreparation = (
  content: GuideContent,
  id: GuideId,
  rationaleInHero: boolean,
  supplement: string,
): string => {
  const { stages, accessPreparation, prerequisites } = content;
  const stage = stages[id];
  const glossary = beginnerGlossaries[id];
  const workspace = workspaceMap(id);
  const termsLabel = workspace ? 'Terms and repositories' : 'Terms before practice';
  const terms = glossary.length
    ? `<details class="prep-fold"><summary>${termsLabel}<span class="terms-count"> · Show ${countOf(glossary.length, '# term|# terms')}</span></summary><section aria-label="Terms before practice" id="course-terms"><dl class="beginner-glossary">${glossary.map(([term, meaning]) => `<div><dt>${term}</dt><dd>${meaning}.</dd></div>`).join('')}</dl>${id === '0a' ? '<p>The values for the GitLab commands will appear before the shared part, when you need them.</p>' : ''}</section>${workspace}</details>`
    : '';
  const goal = stage.learning?.length
    ? `<details class="lesson-goal"><summary id="lesson-goal-title">What you will learn<span class="lesson-goal__film"> · Lesson video</span></summary>${list(stage.learning)}<div class="lesson-goal__links"><a href="#work-steps">To the assignment ↓</a><a href="#lesson-check">Check the result ↓</a></div></details>`
    : '';
  const why =
    stage.rationale && !rationaleInHero
      ? `<details class="prep-fold" id="course-why"><summary>${id === '0a' ? 'Why analysts need Markdown and Git' : 'Why this matters'}</summary>${stage.rationale}</details>`
      : '';
  return `<section class="card card--prep"${hasLevels(id) ? ' id="course-prereq"' : ''}><details class="prep-panel"><summary><h2>Before you start</h2></summary>${accessPreparation[id]}${goal}${why}<details class="prep-fold"><summary>What to prepare</summary><div>${list(prerequisites[id])}<div class="chips">${(stage.tools ?? []).map((tool) => `<span class="chip" translate="no">${tool}</span>`).join('')}</div></div></details>${terms}${supplement}</details></section>`;
};
