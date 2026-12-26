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

const START_WITH_STEP_IDS: ReadonlySet<string> = new Set(['0', '0a', 'sdd', '3']);
const MODEL_ROLE_IDS: ReadonlySet<string> = new Set(['3-star', '4-new', '4-legacy', 'delivery']);

const startCaption = (id: GuideId, stepNumber: string): string => {
  const withStep = START_WITH_STEP_IDS.has(id) || !/^[1-9]\d*$/.test(stepNumber);
  // The arrow character is kept in the source text for the existing dictionaries; the button
  // draws its arrow as an icon, so the visible caption drops the old character.
  const label = withStep ? 'Start ↓' : `Start with step ${stepNumber} ↓`;
  return label.replace(/\s*↓$/u, '');
};

/** The step's route entry: the hero shows its number and carries the intent course name. */
const routeEntry = (id: GuideId): (typeof routeSteps)[number] => {
  const step = routeSteps.find((entry) => entry.id === id);
  if (!step) throw new Error(`Unknown course guide: ${id}`);
  return step;
};

// The "Download .md" file link moves out of the summary sentence into a button next to the
// start button; the summary keeps the link to the example page itself. Only step 3 embeds one.
const FILE_LINK = / \(<a href="(examples\/[^"]+\.md)"[^>]*download[^>]*>[^<]*<\/a>\)/u;

// "Observable result" is a coherent paragraph from data, not a heading. In the
// hero column an accent phrase holds for about four lines (~120 chars);
// longer text set in strong reads as an 8–14 line heading, so it is flagged for guide.css.
const LONG_OUTPUT_CHARS = 120;

export const renderHero = (id: GuideId, stage: HeroStage): Hero => {
  const step = routeEntry(id);
  const course = (step as { course?: string }).course;
  const title = routeLabel({
    number: step.number,
    group: step.group,
    title: stage.title,
    ...(course === undefined ? {} : { course }),
  });
  const fileHref = FILE_LINK.exec(stage.summary)?.[1] ?? '';
  const stepNumber = step.number.trim();
  const startLabel = startCaption(id, stepNumber);
  const model = MODEL_ROLE_IDS.has(id)
    ? `<p class="model-role"><span class="model-label">${modelIcon}With an AI model</span></p>`
    : '';
  const download = fileHref
    ? `<a class="btn btn--link hero-download" href="${fileHref}" download>Download .md · Intent</a>`
    : '';
  return {
    title,
    summary: stage.summary.replace(FILE_LINK, ''),
    actions: `<div class="hero-actions">${model}<a class="btn btn--primary" href="#work-steps">${startLabel}${ARROW_DOWN}</a><a class="btn btn--link" href="#what-to-prepare">What to prepare</a>${download}</div>`,
    output: stage.output,
    longOutput: stage.output.length > LONG_OUTPUT_CHARS,
  };
};
