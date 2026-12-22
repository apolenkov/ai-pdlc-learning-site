import {
  courseNavigationRow,
  escapeHtml,
  renderSiteNavigation,
} from '../navigation/site-navigation-contract.ts';
import { stage as architecture } from '../../maturity-content/architecture.ts';
import { stage as implementation } from '../../maturity-content/implementation.ts';
import { stage as observation } from '../../maturity-content/observation.ts';
import { stage as release } from '../../maturity-content/release.ts';
import { stage as testing } from '../../maturity-content/testing.ts';
import type { StageMap } from '../../maturity-content/types.ts';

type StagePage = {
  path: string;
  stage: StageMap;
  coursePath?: string;
  courseLabel?: string;
  courseCheckPath?: string;
  courseCheckLabel?: string;
  lessonNote?: string;
};

const stageMaps: readonly StagePage[] = [
  {
    path: 'architecture-maturity-map.html',
    stage: architecture,
    coursePath: './guides/a1-architecture.html',
    courseLabel: 'Practice: architecture and design →',
  },
  {
    path: 'implementation-maturity-map.html',
    stage: implementation,
    coursePath: './guides/d1-delivery.html',
    courseLabel: 'Go to the development practicum →',
    courseCheckPath: './guides/d1-delivery.html#lesson-check',
    courseCheckLabel: 'Workshop self-check →',
  },
  {
    path: 'testing-maturity-map.html',
    stage: testing,
    coursePath: './guides/t1-testing.html',
    courseLabel: 'Practice: testing and evidence →',
  },
  {
    path: 'release-maturity-map.html',
    stage: release,
    coursePath: './guides/r1-release.html',
    courseLabel: 'Practice: release decision →',
  },
  {
    path: 'observation-maturity-map.html',
    stage: observation,
    coursePath: './guides/o1-observation.html',
    courseLabel: 'Practice: observing the outcome →',
  },
];

const escape = (value: string): string => escapeHtml(value);

export const renderStageMaturityPages = (): { path: string; content: string }[] =>
  stageMaps.map(
    (
      { path, stage, coursePath, courseLabel, courseCheckPath, courseCheckLabel, lessonNote },
      index,
    ) => {
      const courseHome = courseNavigationRow() === 'customdev' ? '../#sdlc' : './#sdlc';
      const nextStage = stageMaps[index + 1];
      const nextLink = nextStage
        ? `<a href="./${nextStage.path}">Next stage: ${escape(nextStage.stage.title)} →</a>`
        : `<a href="./#sdlc">To the start: stage map →</a>`;
      const previousStage = stageMaps[index - 1];
      const previousLink = previousStage
        ? `<a href="./${previousStage.path}">← Previous stage: ${escape(previousStage.stage.title)}</a>`
        : '';
      const courseLink = coursePath
        ? `<a href="${coursePath}">${escape(courseLabel ?? 'Open the course practicum →')}</a>`
        : '';
      const courseCheckLink = courseCheckPath
        ? `<a href="${courseCheckPath}">${escape(courseCheckLabel ?? 'Workshop self-check →')}</a>`
        : '';
      const goal = stage.goal
        ? `<p class="stage-maturity__goal"><strong>Goal:</strong> ${escape(stage.goal)}</p>`
        : '';
      const courseNote = lessonNote
        ? `<p class="stage-maturity__note">${escape(lessonNote)}</p>`
        : '';
      const levels = stage.levels
        .map(
          (
            level,
            levelIndex,
          ) => `<section class="maturity-pair" aria-labelledby="level-${levelIndex + 1}">
    <h3 id="level-${levelIndex + 1}">Level ${levelIndex + 1} · ${escape(level.title)}</h3>
    <div class="maturity-pair__columns">
      <article class="maturity-practice"><h4>Level ${levelIndex + 1}</h4><p>${escape(level.practice)}</p></article>
      <article class="maturity-ai"><h4>Level ${levelIndex + 1} with AI · assisted</h4><p>${escape(level.ai)}</p></article>
    </div>
    <p class="maturity-check"><strong>A person makes the decision.</strong> ${escape(level.check)}</p>
    <p class="maturity-next"><strong>Next step.</strong> ${escape(level.next)}</p>
  </section>`,
        )
        .join('\n');
      const content = `<!doctype html>
<html lang="en" data-atmos data-section="analysis">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Three team maturity levels for the ${escape(stage.title)} stage of the PDLC, including how AI can help at each level.">
  <title>Maturity: ${escape(stage.title)} · AI PDLC Learning</title>
  <link rel="stylesheet" data-site-nav-styles href="site-nav.css">
  <link rel="stylesheet" data-atmos-styles href="./atmosphere.css">
  <link rel="stylesheet" href="./stage-maturity.css">
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>
  ${renderSiteNavigation({ section: 'sdlc' })}
  <div class="stage-maturity">
    <header class="stage-maturity__intro">
      <p class="maturity-kicker">Stage ${escape(stage.number)} · PDLC</p>
      <h1>Maturity levels: ${escape(stage.title)}</h1>
      ${goal}
      <p>Choose the next level whose criteria can be verified. Each new level includes the previous levels.</p>
      <div class="stage-maturity__links"><a href="./guides/index.html#maturity-levels">For comparison: analysis maturity levels</a>${courseLink}${courseCheckLink}</div>${courseNote}
    </header>
    <main id="main-content" tabindex="-1">
      <section class="stage-maturity__rule" aria-labelledby="evidence-title">
        <h2 id="evidence-title">What to look for</h2>
        <p>${escape(stage.evidence)}</p>
      </section>
      <section class="stage-maturity__levels" aria-labelledby="levels-title">
        <div class="stage-maturity__levels-head"><h2 id="levels-title">Three levels</h2><p>AI helps prepare and check materials. People make and approve decisions.</p></div>
        ${levels}
      </section>
      <nav class="stage-maturity__next" aria-label="Route by stage"><a href="${courseHome}">← PDLC map</a>${previousLink}${nextLink}</nav>
    </main>
  </div>
</body>
</html>`;
      return { path, content };
    },
  );
