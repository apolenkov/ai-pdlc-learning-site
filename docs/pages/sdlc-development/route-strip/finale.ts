// The last card of a course: names the marked steps, the remaining required ones and the way on.
import { groupWord, minutes, routeLabel, type RouteStep, routeTotal } from './model.ts';
import {
  allRequiredMarked,
  nextTargets,
  type PathTarget,
  remainingRequired,
  targetLabel,
} from './path.ts';
import { doneStages } from './progress/progress.ts';
import { loadProgress, safeStorage, subscribeProgress } from './progress/progress-store.ts';

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/gu, (char) => `&#${char.charCodeAt(0)};`);

const PREPARATION_SHORT: Readonly<Record<string, string>> = { '0a': 'Git' };
const ALL_MARKED = '<p class="route-finale__all">All steps are marked</p>';

/**
 * Chip in the finale card: step number, or the first word of a preparation title ("Why", "SDD");
 * "Markdown, Git, GitLab" gets the shorter "Git".
 */
const finaleLabel = (step: RouteStep): string => {
  if (step.number) return step.number;
  const short = PREPARATION_SHORT[step.id];
  if (short) return short;
  if (step.group !== 'prep') return groupWord(step.group);
  return step.title.split(' ')[0] ?? groupWord(step.group);
};

const isIntent = (steps: readonly RouteStep[]): boolean =>
  steps.some((step) => step.course === 'intent');

const remainingHint = (steps: readonly RouteStep[], done: ReadonlySet<string>): string => {
  const links = remainingRequired(steps, done)
    .map((step) => `<a href="${escapeHtml(step.href)}">${escapeHtml(routeLabel(step))}</a>`)
    .join(', ');
  return ['<p class="route-finale__hint">', 'Still to pass: ', links, '</p>'].join('');
};

const intentEnding = (): string =>
  [
    '<p class="route-finale__hint">Check that it is Intent 1:</p>',
    '<ul class="route-finale__check">',
    '<li>It is a separate file for the analysis course: intents/clear-calculation-result.md. <a href="examples/credit-calculator-intents/intents/clear-calculation-result.html">Worked example</a></li>',
    '<li>It has five parts: Problem, Outcome, Boundaries, Success Measures, and Open Questions.</li>',
    '<li>The header names the initiator, decision owner, status, and source.</li>',
    '<li>The intent.md from step 4 is a different document and does not fit step 1.</li>',
    '<li><a href="p1-zachem.html#step-04">No Intent 1 — write it in preparation, section 4.</a></li>',
    '</ul>',
  ].join('');

const finaleLead = (steps: readonly RouteStep[], totalSeconds: number): string => {
  const count = routeTotal(steps);
  if (totalSeconds === 0)
    return isIntent(steps)
      ? `${count} steps and preparation: from problem to an accepted intent.`
      : `${count} steps and preparation: from intent to code.`;
  const duration = minutes(totalSeconds);
  return isIntent(steps)
    ? `${count} steps and preparation: ${duration} of video from problem to an accepted intent.`
    : `${count} steps and preparation: ${duration} of video from intent to code.`;
};

const renderChip = (step: RouteStep, done: ReadonlySet<string>): string =>
  `<li class="${done.has(step.id) ? 'is-marked' : ''}" title="${escapeHtml(routeLabel(step))}">${escapeHtml(finaleLabel(step))}</li>`;

const renderChips = (steps: readonly RouteStep[], done: ReadonlySet<string>): string =>
  steps.map((step) => renderChip(step, done)).join('');

const mapLink = (target: PathTarget): string =>
  `<a class="route-finale__map" href="${escapeHtml(target.href)}">${escapeHtml(targetLabel(target, false))}</a>`;

const renderEnding = (steps: readonly RouteStep[], stageId: string, intent: boolean): string => {
  const links = nextTargets(steps, stageId).map(mapLink).join(' ');
  return intent ? `<div class="route-finale__next">${links}</div>${intentEnding()}` : links;
};

const finaleHeading = (passed: boolean): string => (passed ? 'Route complete' : 'Course route');

const finaleStatus = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
  passed: boolean,
): string => (passed ? ALL_MARKED : remainingHint(steps, done));

const celebrateClass = (celebrate: boolean | undefined): string =>
  celebrate === true ? ' is-celebrating' : '';

type FinaleOptions = Readonly<{
  totalSeconds: number;
  celebrate?: boolean;
  stageId?: string;
}>;

const lastStepId = (steps: readonly RouteStep[]): string => steps.at(-1)?.id ?? '';

export const renderFinale = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
  options: FinaleOptions,
): string => {
  const passed = allRequiredMarked(steps, done);
  const stageId = options.stageId ?? lastStepId(steps);
  const heading = finaleHeading(passed);
  const status = finaleStatus(steps, done, passed);
  const ending = renderEnding(steps, stageId, isIntent(steps));
  const celebrate = celebrateClass(options.celebrate);
  return `<section class="card card--wide route-finale${celebrate}" aria-labelledby="route-finale-title"><h2 id="route-finale-title">${heading}</h2><p class="route-finale__lead">${finaleLead(steps, options.totalSeconds)}</p><ol class="route-finale__codes">${renderChips(steps, done)}</ol>${status}${ending}</section>`;
};

const done = (): ReadonlySet<string> => doneStages(loadProgress(safeStorage()).value);

const totalSeconds = (steps: readonly RouteStep[]): number =>
  steps.reduce((sum, step) => sum + (step.seconds ?? 0), 0);

type MountFinaleInput = Readonly<{
  after: Element;
  steps: readonly RouteStep[];
  stageId: string;
}>;

/** The card stands after the self-check of the last lesson: observation in analysis and i4 in intent. */
export const mountFinale = (doc: Document, input: MountFinaleInput): void => {
  const total = totalSeconds(input.steps);
  const draw = (celebrate: boolean): void => {
    doc.querySelector('.route-finale')?.remove();
    input.after.insertAdjacentHTML(
      'afterend',
      renderFinale(input.steps, done(), { totalSeconds: total, celebrate, stageId: input.stageId }),
    );
  };
  draw(false);
  // Marking the last lesson complete replays the click on the finale card too.
  subscribeProgress((source) => {
    draw(source === 'here' && done().has(input.stageId));
  });
};
