import { stage as analysis } from '../../../maturity-content/analysis.ts';
import { stage as architecture } from '../../../maturity-content/architecture.ts';
import { stage as implementation } from '../../../maturity-content/implementation.ts';
import { stage as observation } from '../../../maturity-content/observation.ts';
import { stage as release } from '../../../maturity-content/release.ts';
import { stage as testing } from '../../../maturity-content/testing.ts';
import type { StageMap } from '../../../maturity-content/types.ts';
import {
  COURSE_STAGES,
  type CourseStage,
  placeOfPage,
} from '../../navigation/course-map/course-stages.ts';
import { escapeHtml, renderSiteNavigation } from '../../navigation/site-navigation-contract.ts';

const stageMaps: readonly StageMap[] = [
  analysis,
  architecture,
  implementation,
  testing,
  release,
  observation,
];

const escape = (value: string): string => escapeHtml(value);

const renderCheck = (check: string | undefined): string =>
  check === undefined
    ? ''
    : `<p class="maturity-check"><strong>A person makes the decision.</strong> ${escape(check)}</p>`;

const renderLevel = (level: StageMap['levels'][number], index: number): string => {
  const number = index + 1;
  return `<section class="maturity-pair" aria-labelledby="level-${number}">
    <h3 id="level-${number}">Level ${number} · ${escape(level.title)}</h3>
    <div class="maturity-pair__columns">
      <article class="maturity-practice"><h4>Level ${number}</h4><p>${escape(level.practice)}</p></article>
      <article class="maturity-ai"><h4>Level ${number} with AI · assisted</h4><p>${escape(level.ai)}</p></article>
    </div>
    ${renderCheck(level.check)}
  </section>`;
};

const renderLevels = (stage: StageMap): string => `
      <section class="stage-maturity__levels" aria-labelledby="levels-title">
        <div class="stage-maturity__levels-head"><h2 id="levels-title">Three levels</h2><p>AI helps prepare and check materials. People make and approve decisions.</p></div>
        ${stage.levels.map(renderLevel).join('\n')}
      </section>
    `;

const renderPage = ({ number, name, levels }: CourseStage, stage: StageMap): string => {
  const title = escape(name);
  return `<!doctype html>
<html lang="en" data-atmos data-section="analysis">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Three team maturity levels for the ${title} stage of the PDLC, including how AI can help at each level.">
  <title>Maturity level: ${title} · AI PDLC Learning</title>
  <link rel="stylesheet" data-site-nav-styles href="site-nav.css">
  <link rel="stylesheet" data-atmos-styles href="./atmosphere.css">
  <link rel="stylesheet" href="./stage-maturity.css">
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>
  ${renderSiteNavigation({ place: placeOfPage(levels) })}
  <div class="stage-maturity">
    <header class="stage-maturity__intro">
      <p class="maturity-kicker">Stage ${String(number).padStart(2, '0')} · PDLC</p>
      <h1>Maturity level: ${title}</h1>
      <p>A team is at a level when it meets all its criteria and those of the earlier levels. ${escape(stage.evidence)}</p>
    </header>
    <main id="main-content" tabindex="-1">${renderLevels(stage)}</main>
  </div>
</body>
</html>`;
};

/** The maturity pages the build writes itself; the intent map is a source page. */
export const renderStageMaturityPages = (): { path: string; content: string }[] =>
  COURSE_STAGES.flatMap((stage) => {
    const map = stageMaps.find(({ number }) => Number(number) === stage.number);
    return map ? [{ path: stage.levels, content: renderPage(stage, map) }] : [];
  });
