import { COURSE_STAGES, type CourseStage, placeOfPage } from '../navigation/course-stages.ts';
import { escapeHtml, renderSiteNavigation } from '../navigation/site-navigation-contract.ts';
import { stage as architecture } from '../../maturity-content/architecture.ts';
import { stage as implementation } from '../../maturity-content/implementation.ts';
import { stage as observation } from '../../maturity-content/observation.ts';
import { stage as release } from '../../maturity-content/release.ts';
import { stage as testing } from '../../maturity-content/testing.ts';
import type { StageMap } from '../../maturity-content/types.ts';

/** Number of the requirements analysis: its page has the name and the switch, the levels come with their text. */
const ANALYSIS = 2;
const stageMaps: readonly StageMap[] = [
  architecture,
  implementation,
  testing,
  release,
  observation,
];

const escape = (value: string): string => escapeHtml(value);

const renderLevel = (level: StageMap['levels'][number], index: number): string => {
  const number = index + 1;
  return `<section class="maturity-pair" aria-labelledby="level-${number}">
    <h3 id="level-${number}">Level ${number} · ${escape(level.title)}</h3>
    <div class="maturity-pair__columns">
      <article class="maturity-practice"><h4>Level ${number}</h4><p>${escape(level.practice)}</p></article>
      <article class="maturity-ai"><h4>Level ${number} with AI · assisted</h4><p>${escape(level.ai)}</p></article>
    </div>
    <p class="maturity-check"><strong>A person makes the decision.</strong> ${escape(level.check)}</p>
    <p class="maturity-next"><strong>Next step.</strong> ${escape(level.next)}</p>
  </section>`;
};

const renderLevels = (stage: StageMap): string => `
      <section class="stage-maturity__rule" aria-labelledby="evidence-title">
        <h2 id="evidence-title">What to look for</h2>
        <p>${escape(stage.evidence)}</p>
      </section>
      <section class="stage-maturity__levels" aria-labelledby="levels-title">
        <div class="stage-maturity__levels-head"><h2 id="levels-title">Three levels</h2><p>AI helps prepare and check materials. People make and approve decisions.</p></div>
        ${stage.levels.map(renderLevel).join('\n')}
      </section>
    `;

const renderIntro = (stage: StageMap): string => {
  const goal = stage.goal
    ? `<p class="stage-maturity__goal"><strong>Goal:</strong> ${escape(stage.goal)}</p>`
    : '';
  return `
      ${goal}
      <p>Choose the next level whose criteria can be verified. Each new level includes the previous levels.</p>`;
};

const renderPage = ({ number, name, levels }: CourseStage, stage?: StageMap): string => {
  const title = escape(name);
  return `<!doctype html>
<html lang="en" data-atmos data-section="analysis">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Three team maturity levels for the ${title} stage of the PDLC, including how AI can help at each level.">
  <title>Maturity: ${title} · AI PDLC Learning</title>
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
      <h1>Maturity levels: ${title}</h1>${stage ? renderIntro(stage) : ''}
    </header>
    <main id="main-content" tabindex="-1">${stage ? renderLevels(stage) : ''}</main>
  </div>
</body>
</html>`;
};

/** The maturity pages the build writes itself; the intent map is a source page. */
export const renderStageMaturityPages = (): { path: string; content: string }[] =>
  COURSE_STAGES.flatMap((stage) => {
    const map = stageMaps.find(({ number }) => Number(number) === stage.number);
    if (!map && stage.number !== ANALYSIS) return [];
    return [{ path: stage.levels, content: renderPage(stage, map) }];
  });
