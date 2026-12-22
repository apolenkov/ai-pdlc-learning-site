import routeSteps from '../route-steps.json' with { type: 'json' };
import type { GuideId, LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { modelIcon, routeLabel } from './common.ts';

export type HeroStage = Pick<LearnerGuide, 'title' | 'summary' | 'output'>;

/** Text and markup of the lesson header; the build puts them into the page shell. */
export type Hero = {
  title: string;
  summary: string;
  /** Blocks right after the summary paragraph: model mark, download and start buttons. */
  actions: string;
  output: string;
  /** Long results read as an explanation in the card, not as a heading (guide.css). */
  longOutput: boolean;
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
  // The "Download .md" file link moves out of the summary sentence into a button next to "Start ↓";
  // the summary keeps the link to the example page itself. Only step 3 embeds a download this way.
  const fileLink = / \(<a href="(examples\/[^"]+\.md)"[^>]*download[^>]*>[^<]*<\/a>\)/u;
  const fileHref = fileLink.exec(stage.summary)?.[1] ?? '';
  const stepNumber = String(step.number ?? '').trim();
  // "Start ↓" — preparation and step 3 (decision ca925859) and steps with a letter suffix (6a/6b):
  // inner course steps are named without a suffix; the step-naming test checks this.
  const startLabel =
    ['0', '0a', 'sdd', '3'].includes(id) || !/^[1-9]\d*$/.test(stepNumber)
      ? 'Start ↓'
      : `Start with step ${stepNumber} ↓`;
  const model = ['3-star', '4-new', '4-legacy', 'delivery'].includes(id)
    ? `<p class="model-role"><span class="model-label">${modelIcon}With an AI model</span></p>`
    : '';
  const download = fileHref
    ? `<a class="hero-download" href="${fileHref}" download>Download .md · Intent</a>`
    : '';
  // "Observable result" is a coherent paragraph from data, not a heading. In the
  // hero 19rem column an accent phrase holds for about four lines (~120 chars);
  // longer text set in strong reads as an 8–14 line heading, so it is flagged for guide.css.
  return {
    title,
    summary: stage.summary.replace(fileLink, ''),
    actions: `${model}${download}<a class="hero-start" href="#work-steps">${startLabel}</a>`,
    output: stage.output,
    longOutput: stage.output.length > 120,
  };
};
