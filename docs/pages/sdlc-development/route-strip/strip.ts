// The course route strip: 48 px under the menu, a row of signs and the current step.
import { type Group, GROUP_WORDS, routeLabel, routeState, type RouteStep } from './model.ts';
import { nextTargets, type PathTarget, previousStep, targetLabel } from './path.ts';
import { doneStages } from './progress.ts';
import { loadProgress, safeStorage, subscribeProgress } from './progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';
import { renderSymbol } from './symbol.ts';

export { STEPS, STEPS_INTENT };

type State = ReturnType<typeof routeState>;
const GROUPS: Group[] = ['prep', 'practice', 'after', 'check'];

/** Labels are plain text: escaped the same way inside an attribute and between tags. */
const attr = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/** What a screen reader hears after the name of a step. */
const SPOKEN = { passed: ' — passed', current: ' — you are here', ahead: '' } as const;
const CHECKED = ' — self-check complete';
const chevron = (offset: number): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${offset < 0 ? 'm14 6-6 6 6 6' : 'm10 6 6 6-6 6'}"/></svg>`;

const renderArrow = (
  cls: string,
  target: Readonly<{ href: string; label: string }> | undefined,
  offset: number,
  label: string,
): string =>
  target
    ? `<a class="${cls}" href="${attr(target.href)}" aria-label="${label}: ${attr(target.label)}">${chevron(offset)}</a>`
    : `<span class="${cls}" role="link" aria-disabled="true" aria-label="${label}">${chevron(offset)}</span>`;

const edgeTarget = (
  steps: RouteStep[],
  position: RouteStep,
  offset: -1 | 1,
): Readonly<{ href: string; label: string }> | undefined => {
  if (offset < 0) {
    const previous = previousStep(steps, position.id);
    return previous ? { href: previous.href, label: routeLabel(previous) } : undefined;
  }
  const next: PathTarget | undefined = nextTargets(steps, position.id)[0];
  return next ? { href: next.href, label: targetLabel(next, false) } : undefined;
};

const renderEdge = (steps: RouteStep[], position: RouteStep | undefined, offset: -1 | 1): string =>
  renderArrow(
    `course-route__edge course-route__edge--${offset < 0 ? 'prev' : 'next'}`,
    position ? edgeTarget(steps, position, offset) : undefined,
    offset,
    offset < 0 ? 'Back' : 'Next',
  );

/** A group is completed by its required lessons; preparation has no required lesson, so all four of its lessons count. */
const isCompleted = (steps: RouteStep[], state: State, group: Group): boolean => {
  const members = steps.filter((step) => step.group === group);
  const counted = group === 'prep' ? members : members.filter((step) => step.required);
  return counted.length > 0 && counted.every((step) => state.done.has(step.id));
};

const renderStep = (
  steps: RouteStep[],
  state: State,
  step: RouteStep,
  checked: boolean,
): string => {
  const at = steps.indexOf(step);
  const mark = state.states[step.id] ?? 'ahead';
  const spoken = SPOKEN[mark] + (checked ? CHECKED : '');
  const groupName = GROUP_WORDS[step.group];
  const label = routeLabel(step).replace(
    new RegExp(`^${groupName}[\\s\\u00a0]*·[\\s\\u00a0]*`, 'u'),
    '',
  );
  const prefix = step.number || step.group !== 'prep' ? groupName : `${groupName} ${at + 1}`;
  const title = `${prefix} · ${label}`;
  return `<li data-route-id="${step.id}" class="course-route__step is-${mark}${step.branchOf ? ' is-branch' : ''}"><a class="course-route__dot" href="${step.href}" title="${attr(title)}${spoken}" aria-label="${attr(title)}${spoken}"${mark === 'current' ? ' aria-current="step"' : ''}>${renderSymbol(step, checked)}<span class="course-route__sr">${attr(title)}${spoken}</span></a></li>`;
};

const renderGroup = (steps: RouteStep[], state: State, group: Group): string => {
  const members = steps.filter((step) => step.group === group);
  const items = members
    .map((step) => renderStep(steps, state, step, state.done.has(step.id)))
    .join('');
  return `<li class="course-route__group course-route__group--${group}${state.group === group ? ' is-now' : ''}"><span class="course-route__word">${GROUP_WORDS[group]}</span><ol class="course-route__steps">${items}</ol></li>`;
};

const renderContents =
  '<button class="btn btn--s course-route__toc" type="button" popovertarget="step-toc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"></path></svg><span class="course-route__toc-label">Contents</span></button>';

export const renderStrip = (steps: RouteStep[], state: State, currentId: string | null): string => {
  const current = steps.find((step) => step.id === currentId);
  if (!current) return '';
  const label = routeLabel(current);
  const groups = GROUPS.filter((group) => steps.some((step) => step.group === group));
  const completed = groups.filter((group) => isCompleted(steps, state, group));
  const completedText = `${completed.length} of ${groups.length} completed`;
  const status = `<p class="course-route__status"><strong title="${attr(label)}">${attr(label)}</strong><span class="course-route__completed">${completedText}</span></p>`;
  const title = `<p class="course-route__title" title="${attr(label)}"><span class="course-route__sign" aria-hidden="true">${renderSymbol(current, state.done.has(current.id))}</span><span class="course-route__title-text" tabindex="0">${attr(label)}</span></p>`;
  // The title is first, as on a phone screen: Tab follows what the reader sees.
  return `<nav class="course-route" aria-label="Course route">${title}${renderEdge(steps, current, -1)}<ol class="course-route__groups">${groups.map((group) => renderGroup(steps, state, group)).join('')}</ol>${status}${renderEdge(steps, current, 1)}${renderContents}</nav>`;
};

const currentStrip = (steps: RouteStep[], currentId: string): string =>
  renderStrip(
    steps,
    routeState(steps, currentId, doneStages(loadProgress(safeStorage()).value)),
    currentId,
  );

const syncContents = (strip: HTMLElement, doc: Document): void => {
  if (doc.getElementById('step-toc') === null) strip.querySelector('.course-route__toc')?.remove();
  else if (strip.querySelector('.course-route__toc') === null)
    strip.insertAdjacentHTML('beforeend', renderContents);
};

/** The strip of a lesson page before any progress is known: the build puts it into the HTML, so nothing moves when the script starts. */
export const renderLessonStrip = (stageId: string, course: string | undefined): string => {
  const steps = course === 'intent' ? STEPS_INTENT : STEPS;
  return renderStrip(steps, routeState(steps, stageId, new Set()), stageId);
};

/** The current step comes from body[data-stage]; the course map has no strip. */
export const mountStrip = (doc: Document): HTMLElement | null => {
  const stage = doc.body.dataset.stage ?? null;
  const steps = doc.body.dataset.course === 'intent' ? STEPS_INTENT : STEPS;
  if (!stage || !steps.some((step) => step.id === stage) || doc.getElementById('course-map'))
    return null;
  const nav = doc.querySelector<HTMLElement>('[data-global-nav]');
  if (!nav) return null;
  const prerendered = nav.parentElement?.querySelector<HTMLElement>(':scope > .course-route');
  if (!prerendered) nav.insertAdjacentHTML('afterend', currentStrip(steps, stage));
  const strip = prerendered ?? nav.nextElementSibling;
  if (!(strip instanceof HTMLElement)) return null;
  const passedNow = (): ReadonlySet<string> => doneStages(loadProgress(safeStorage()).value);
  const samePassed = (left: ReadonlySet<string>, right: ReadonlySet<string>): boolean =>
    left.size === right.size && [...left].every((id) => right.has(id));
  const redraw = (): void => {
    const template = doc.createElement('template');
    template.innerHTML = currentStrip(steps, stage);
    const next = template.content.firstElementChild;
    if (!(next instanceof HTMLElement)) return;
    strip.innerHTML = next.innerHTML;
    syncContents(strip, doc);
  };
  syncContents(strip, doc);
  let passed = passedNow();
  // The build knows no marks, so only a reader with a finished self-check needs another drawing.
  if (prerendered && passed.size > 0) redraw();
  subscribeProgress(() => {
    const now = passedNow();
    if (!samePassed(passed, now)) {
      passed = now;
      redraw();
    }
  });
  return strip;
};
