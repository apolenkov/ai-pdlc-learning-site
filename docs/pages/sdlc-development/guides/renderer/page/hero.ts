import type { GuideId, LearnerGuide } from '../../../../../../scripts/learner-guide-types.ts';
import routeSteps from '../../route-steps.json' with { type: 'json' };
import { modelIcon, routeLabel } from '../common.ts';

export type HeroStage = Pick<LearnerGuide, 'title' | 'summary' | 'output'>;

/** Text and markup of the lesson header; the build puts them into the page shell. */
export interface Hero {
  title: string;
  summary: string;
  /** Blocks right after the summary paragraph: model mark, download and start buttons. */
  actions: string;
  output: string;
  /** Long results read as an explanation in the card, not as a heading (guide.css). */
  longOutput: boolean;
}

const ARROW_DOWN =
  '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>';

const startCaption = (id: GuideId, stepNumber: string): string => {
  const withStep = ['0', '0a', 'sdd', '3'].includes(id) || !/^[1-9]\d*$/.test(stepNumber);
  // The arrow character is kept in the source text for the existing dictionaries; the button
  // draws its arrow as an icon, so the visible caption drops the old character.
  const label = withStep ? 'Start ↓' : `Start with step ${stepNumber} ↓`;
  return label.replace(/\s*↓$/u, '');
};

export const renderHero = (id: GuideId, stage: HeroStage): Hero => {
  const step = routeSteps.find((entry) => entry.id === id)!;
  const course = (step as { course?: string }).course;
  const title = routeLabel({
    number: step.number,
    group: step.group,
    title: stage.title,
    ...(course === undefined ? {} : { course }),
  });
  // The "Download .md" file link moves out of the summary sentence into a button next to the
  // start button; the summary keeps the link to the example page itself. Only step 3 embeds one.
  const fileLink = / \(<a href="(examples\/[^"]+\.md)"[^>]*download[^>]*>[^<]*<\/a>\)/u;
  const fileHref = fileLink.exec(stage.summary)?.[1] ?? '';
  const stepNumber = String(step.number ?? '').trim();
  const startLabel = startCaption(id, stepNumber);
  const model = ['3-star', '4-new', '4-legacy', 'delivery'].includes(id)
    ? `<p class="model-role"><span class="model-label">${modelIcon}With an AI model</span></p>`
    : '';
  const download = fileHref
    ? `<a class="btn btn--link hero-download" href="${fileHref}" download>Download .md · Intent</a>`
    : '';
  // "Observable result" is a coherent paragraph from data, not a heading. In the
  // hero column an accent phrase holds for about four lines (~120 chars);
  // longer text set in strong reads as an 8–14 line heading, so it is flagged for guide.css.
  return {
    title,
    summary: stage.summary.replace(fileLink, ''),
    actions: `<div class="hero-actions">${model}<a class="btn btn--primary" href="#work-steps">${startLabel}${ARROW_DOWN}</a><a class="btn btn--link" href="#what-to-prepare">What to prepare</a>${download}</div>`,
    output: stage.output,
    longOutput: stage.output.length > 120,
  };
};
