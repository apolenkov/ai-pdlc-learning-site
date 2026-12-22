import routeSteps from '../route-steps.json' with { type: 'json' };
import type { GuideId, LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { modelIcon, routeLabel } from './common.ts';

/** Minimal DOM surface of the hero shell: lets rendering be checked without a browser. */
export type HeroStage = Pick<LearnerGuide, 'title' | 'summary' | 'output'>;
export type HeroHeading = Pick<Element, 'textContent'>;
export type HeroSummary = Pick<Element, 'innerHTML' | 'insertAdjacentHTML'>;
export type HeroProof = Pick<Element, 'setAttribute' | 'textContent'>;

export const mountHero = (
  id: GuideId,
  stage: HeroStage,
  heading: HeroHeading,
  summary: HeroSummary,
  proof: HeroProof,
): void => {
  const step = routeSteps.find((entry) => entry.id === id)!;
  const course = (step as { course?: string }).course;
  const title = routeLabel({
    number: step.number,
    group: step.group,
    title: stage.title,
    ...(course === undefined ? {} : { course }),
  });
  document.title = `${title} · AI PDLC Learning`;
  heading.textContent = title;
  // The "Download .md" file link moves out of the summary sentence into a button next to "Start ↓";
  // the summary keeps the link to the example page itself. Only step 3 embeds a download this way.
  const fileLink = / \(<a href="(examples\/[^"]+\.md)"[^>]*download[^>]*>[^<]*<\/a>\)/u;
  const fileHref = fileLink.exec(stage.summary)?.[1] ?? '';
  summary.innerHTML = stage.summary.replace(fileLink, '');
  const stepNumber = String(step.number ?? '').trim();
  // "Start ↓" — preparation and step 3 (decision ca925859) and steps with a letter suffix (6a/6b):
  // inner course steps are named without a suffix; the step-naming test checks this.
  const startLabel =
    ['0', '0a', 'sdd', '3'].includes(id) || !/^[1-9]\d*$/.test(stepNumber)
      ? 'Start ↓'
      : `Start with step ${stepNumber} ↓`;
  summary.insertAdjacentHTML(
    'afterend',
    `<a class="hero-start" href="#work-steps">${startLabel}</a>`,
  );
  if (fileHref)
    summary.insertAdjacentHTML(
      'afterend',
      `<a class="hero-download" href="${fileHref}" download>Download .md · Intent</a>`,
    );
  if (['3-star', '4-new', '4-legacy', 'delivery'].includes(id)) {
    summary.insertAdjacentHTML(
      'afterend',
      `<p class="model-role"><span class="model-label">${modelIcon}With an AI model</span></p>`,
    );
  }
  // "Observable result" is a coherent paragraph from data, not a heading. In the
  // hero 19rem column an accent phrase holds for about four lines (~120 chars);
  // longer text set in strong reads as an 8–14 line heading.
  // So long text is flagged with an attribute and renders as an explanation in the card
  // (guide.css), while short strong runs on the course map and other pages stay unchanged.
  if (stage.output.length > 120) proof.setAttribute('data-output', 'long');
  proof.textContent = stage.output;
};
