import type { GuideContent, GuideId } from '../../../../../scripts/learner-guide-types.ts';
import { countOf, list } from './common.ts';
import { beginnerGlossaries } from './glossaries.ts';
import { workspaceMap } from './page/workspace.ts';

/** Terms fold: only when the guide has a glossary; 0a adds a note about GitLab values. */
const termsFold = (id: GuideId, glossary: [string, string][], workspace: string): string => {
  if (glossary.length === 0) return '';
  const termsLabel = workspace ? 'Terms and repositories' : 'Terms before practice';
  const gitlabNote =
    id === '0a'
      ? '<p>The values for the GitLab commands will appear before the shared part, when you need them.</p>'
      : '';
  const rows = glossary
    .map(([term, meaning]) => `<div><dt>${term}</dt><dd>${meaning}.</dd></div>`)
    .join('');
  return `<details class="prep-fold"><summary>${termsLabel}<span class="terms-count"> · Show ${countOf(glossary.length, '# term|# terms')}</span></summary><section aria-label="Terms before practice" id="course-terms"><dl class="beginner-glossary">${rows}</dl>${gitlabNote}</section>${workspace}</details>`;
};

/** "Why this matters" fold: hidden when the rationale already stands in the hero. */
const whyFold = (id: GuideId, rationale: string | undefined, rationaleInHero: boolean): string => {
  if (!rationale || rationaleInHero) return '';
  const whyTitle = id === '0a' ? 'Why analysts need Markdown and Git' : 'Why this matters';
  return `<details class="prep-fold" id="course-why"><summary>${whyTitle}</summary>${rationale}</details>`;
};

/** Extra blocks next to the preparation card: the hero rationale flag and the per-guide supplement. */
interface PreparationOptions {
  rationaleInHero: boolean;
  supplement: string;
}

export const renderPreparation = (
  content: GuideContent,
  id: GuideId,
  options: PreparationOptions,
): string => {
  const { rationaleInHero, supplement } = options;
  const { stages, accessPreparation, prerequisites } = content;
  const stage = stages[id];
  const glossary = beginnerGlossaries[id];
  const workspace = workspaceMap(id);
  const why = whyFold(id, stage.rationale, rationaleInHero);
  return `<section class="card card--prep" id="course-prereq"><details class="prep-panel"><summary><h2>Before you start</h2></summary>${accessPreparation[id]}${why}<details class="prep-fold" id="what-to-prepare"><summary>What to prepare</summary><div>${list(prerequisites[id])}<div class="chips">${(stage.tools ?? []).map((tool) => `<span class="chip" translate="no">${tool}</span>`).join('')}</div></div></details>${termsFold(id, glossary, workspace)}${supplement}</details></section>`;
};
