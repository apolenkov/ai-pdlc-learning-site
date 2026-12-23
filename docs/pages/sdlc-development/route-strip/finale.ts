// The last card of a course: names the marked steps, the remaining required ones and the way on.
import { groupWord, minutes, routeLabel, type RouteStep, routeTotal } from './model.ts';
import { allRequiredMarked, remainingRequired } from './path.ts';
import { doneStages } from './progress.ts';
import { loadProgress, safeStorage, subscribeProgress } from './progress-store.ts';

export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/gu, (char) => `&#${char.charCodeAt(0)};`);

/**
 * Chip in the finale card: step number, or the first word of a preparation title ("Why", "SDD");
 * "Markdown, Git, GitLab" gets the shorter "Git".
 */
const finaleLabel = (step: RouteStep): string =>
  step.number ||
  { '0a': 'Git' }[step.id] ||
  (step.group === 'prep'
    ? (step.title.split(' ')[0] ?? groupWord(step.group))
    : groupWord(step.group));

/** Every required lesson is marked; optional preparation and branches can be skipped. */
export const allMarked = (steps: readonly RouteStep[], done: ReadonlySet<string>): boolean =>
  allRequiredMarked(steps, done);

const remainingHint = (steps: readonly RouteStep[], done: ReadonlySet<string>): string => {
  const links = remainingRequired(steps, done)
    .map((step) => `<a href="${escapeHtml(step.href)}">${escapeHtml(routeLabel(step))}</a>`)
    .join(', ');
  return ['<p class="route-finale__hint">', 'Still to pass: ', links, '</p>'].join('');
};

const intentEnding = (): string =>
  [
    '<div class="route-finale__next">',
    '<a class="route-finale__map" href="p1-zachem.html">Preparation for analysis</a> ',
    '<a class="route-finale__map" href="s1-git.html">I have Intent 1 — go to step 1</a>',
    '</div>',
    '<p class="route-finale__hint">Check that it is Intent 1:</p>',
    '<ul class="route-finale__check">',
    '<li>It is a separate file for the analysis course: intents/clear-calculation-result.md. <a href="examples/credit-calculator-intents/intents/clear-calculation-result.html">Worked example</a></li>',
    '<li>It has five parts: Problem, Outcome, Boundaries, Success Measures, and Open Questions.</li>',
    '<li>The header names the initiator, decision owner, status, and source.</li>',
    '<li>The intent.md from step 4 is a different document and does not fit step 1.</li>',
    '<li><a href="p1-zachem.html#step-04">No Intent 1 — write it in preparation, section 4.</a></li>',
    '</ul>',
  ].join('');

export const renderFinale = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
  totalSeconds: number,
  celebrate = false,
): string => {
  const labels = steps
    .map(
      (step) =>
        `<li class="${done.has(step.id) ? 'is-marked' : ''}" title="${escapeHtml(routeLabel(step))}">${escapeHtml(finaleLabel(step))}</li>`,
    )
    .join('');
  const passed = allMarked(steps, done);
  const all = passed
    ? '<p class="route-finale__all">All steps are marked</p>'
    : remainingHint(steps, done);
  const ending = steps.some((step) => step.course === 'intent')
    ? intentEnding()
    : '<a class="route-finale__map" href="index.html#course-map">Course map</a>';
  return `<section class="card card--wide route-finale${celebrate ? ' is-celebrating' : ''}" aria-labelledby="route-finale-title"><h2 id="route-finale-title">${passed ? 'Route complete' : 'Course route'}</h2><p class="route-finale__lead">${routeTotal(steps)} steps and preparation: ${minutes(totalSeconds)} of video from intent to code. The route line at the top counts only your path: branches without approval are not part of its minutes.</p><ol class="route-finale__codes">${labels}</ol>${all}${ending}</section>`;
};

const done = (): ReadonlySet<string> => doneStages(loadProgress(safeStorage()).value);

const totalSeconds = (steps: readonly RouteStep[]): number =>
  steps.reduce((sum, step) => sum + (step.seconds ?? 0), 0);

/** The card stands after the self-check of the last lesson: observation in analysis and i4 in intent. */
export const mountFinale = (
  doc: Document,
  after: Element,
  steps: readonly RouteStep[],
  stageId: string,
): void => {
  const total = totalSeconds(steps);
  const draw = (celebrate: boolean): void => {
    doc.querySelector('.route-finale')?.remove();
    after.insertAdjacentHTML('afterend', renderFinale(steps, done(), total, celebrate));
  };
  draw(false);
  // Marking the last lesson complete replays the click on the finale card too.
  subscribeProgress((source) => {
    draw(source === 'here' && done().has(stageId));
  });
};
