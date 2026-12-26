// The course route strip: 48 px under the menu, a row of signs and the current step.
import {
  countUnits,
  GROUP_WORDS,
  partOf,
  routeLabel,
  routeState,
  type RouteStep,
} from './model.ts';
import { nextTargets, type PathTarget, previousStep, targetLabel } from './path.ts';
import { doneStages } from './progress/progress.ts';
import { loadProgress, safeStorage, subscribeProgress } from './progress/progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';
import { renderSymbol } from './symbol.ts';

export { STEPS, STEPS_INTENT };

type State = ReturnType<typeof routeState>;

/** The stage of a step, named as the menu names it: the route data carries the name. */
const stageWord = (step: RouteStep): string => step.stage ?? GROUP_WORDS[step.group];

/** A lesson without a number follows its stage; a stage and a lesson of one name are said once. */
const stripLabel = (step: RouteStep): string => {
  if (step.number) return routeLabel(step);
  const stage = stageWord(step);
  return stage === step.title ? stage : `${stage}\u00a0· ${step.title}`;
};

/** The page of the stage of a lesson, from the folder of the lessons; a stage of one lesson has no other page. */
const STAGE_PAGES: Readonly<Record<string, string>> = {
  preparation: 'preparation.html',
  intent: 'intent.html',
  analysis: 'index.html',
};

/** The name of the stage as a link to its page, where the stage has one. */
const stageName = (step: RouteStep, cls: string): string => {
  const href = STAGE_PAGES[partOf(step)];
  return href === undefined ? '' : `<a class="${cls}" href="${href}">${attr(stageWord(step))}</a>`;
};

/** Above the title on a phone: the stage of the lesson; a stage and a lesson of one name are said once. */
const phoneStage = (step: RouteStep): string =>
  stageName(step, 'course-route__stage') ||
  (stageWord(step) === step.title
    ? ''
    : `<span class="course-route__stage">${attr(stageWord(step))}</span>`);

/** The name of a sign: the stage, then the step; preparation lessons are counted. */
const signTitle = (step: RouteStep, at: number): string => {
  if (step.group === 'prep') return `${stageWord(step)} ${at + 1} · ${step.title}`;
  if (step.number && !step.course) return `${stageWord(step)} · ${routeLabel(step)}`;
  return stripLabel(step);
};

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

/** Where the strip of the current lesson is mounted: the steps of its course and its step id. */
interface StripPlacement {
  steps: RouteStep[];
  stage: string;
}

/** An edge of the strip: the back arrow or the next one, each with its spoken name. */
interface EdgeKind {
  offset: -1 | 1;
  label: string;
}

const BACK: EdgeKind = { offset: -1, label: 'Back' };
const NEXT: EdgeKind = { offset: 1, label: 'Next' };

const renderArrow = (
  cls: string,
  target: Readonly<{ href: string; label: string }> | undefined,
  edge: EdgeKind,
): string =>
  target
    ? `<a class="${cls}" href="${attr(target.href)}" aria-label="${edge.label}: ${attr(target.label)}">${chevron(edge.offset)}</a>`
    : `<span class="${cls}" role="link" aria-disabled="true" aria-label="${edge.label}">${chevron(edge.offset)}</span>`;

const edgeTarget = (
  steps: RouteStep[],
  position: RouteStep,
  offset: -1 | 1,
): Readonly<{ href: string; label: string }> | undefined => {
  if (offset < 0) {
    const previous = previousStep(steps, position.id);
    return previous ? { href: previous.href, label: stripLabel(previous) } : undefined;
  }
  const next: PathTarget | undefined = nextTargets(steps, position.id)[0];
  if (!next) return undefined;
  return { href: next.href, label: next.step ? stripLabel(next.step) : targetLabel(next) };
};

const renderEdge = (steps: RouteStep[], position: RouteStep | undefined, edge: EdgeKind): string =>
  renderArrow(
    `course-route__edge course-route__edge--${edge.offset < 0 ? 'prev' : 'next'}`,
    position ? edgeTarget(steps, position, edge.offset) : undefined,
    edge,
  );

const renderStep = (steps: RouteStep[], state: State, step: RouteStep): string => {
  const mark = state.states[step.id] ?? 'ahead';
  const checked = state.done.has(step.id);
  const spoken = SPOKEN[mark] + (checked ? CHECKED : '');
  const title = signTitle(step, steps.indexOf(step));
  return `<li data-route-id="${step.id}" class="course-route__step is-${mark}${step.branchOf ? ' is-branch' : ''}"><a class="course-route__dot" href="${step.href}" title="${attr(title)}${spoken}" aria-label="${attr(title)}${spoken}"${mark === 'current' ? ' aria-current="step"' : ''}>${renderSymbol(step, checked)}<span class="course-route__sr">${attr(title)}${spoken}</span></a></li>`;
};

/** The signs of one part of the course: the preparation or the steps of a stage, never both. */
const renderPart = (steps: RouteStep[], state: State, current: RouteStep): string => {
  const items = steps.map((step) => renderStep(steps, state, step)).join('');
  const word =
    stageName(current, 'course-route__word') ||
    `<span class="course-route__word">${stageWord(current)}</span>`;
  return `<li class="course-route__group course-route__group--${current.group} is-now">${word}<ol class="course-route__steps">${items}</ol></li>`;
};

const renderContents =
  '<button class="btn btn--s course-route__toc" type="button" popovertarget="step-toc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"></path></svg><span class="course-route__toc-label">Contents</span></button>';

export const renderStrip = (steps: RouteStep[], state: State, currentId: string | null): string => {
  const current = steps.find((step) => step.id === currentId);
  if (!current) return '';
  const label = stripLabel(current);
  const own = steps.filter((step) => partOf(step) === partOf(current));
  const { passed, total } = countUnits(own, state.done);
  const completedText = `${passed} of ${total} completed`;
  const status = `<p class="course-route__status"><strong title="${attr(label)}">${attr(label)}</strong><span class="course-route__completed">${completedText}</span></p>`;
  const title = `<p class="course-route__title" title="${attr(label)}"><span class="course-route__sign" aria-hidden="true">${renderSymbol(current, state.done.has(current.id))}</span><span class="course-route__name">${phoneStage(current)}<span class="course-route__title-text">${attr(current.title)}</span></span></p>`;
  // The title is first, as on a phone screen: Tab follows what the reader sees.
  return `<nav class="course-route" aria-label="Course route">${title}${renderEdge(steps, current, BACK)}<ol class="course-route__groups">${renderPart(own, state, current)}</ol>${status}${renderEdge(steps, current, NEXT)}${renderContents}</nav>`;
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

/** Enlarged text makes the strip taller than the header it is counted in: an anchor stops below the strip. */
const keepAnchorsClear = (strip: HTMLElement): void => {
  const Observer = strip.ownerDocument.defaultView?.ResizeObserver;
  if (!Observer) return;
  new Observer(() => {
    strip.ownerDocument.documentElement.style.setProperty(
      '--course-route-height',
      `${strip.offsetHeight}px`,
    );
  }).observe(strip);
};

/** The lesson the page shows on the route: its step from body[data-stage]; the course map has no strip. */
const pageStage = (doc: Document, steps: RouteStep[]): string | undefined => {
  const stage = doc.body.dataset.stage;
  if (stage === undefined || !steps.some((step) => step.id === stage)) return undefined;
  return doc.getElementById('course-map') ? undefined : stage;
};

/** The strip next to the menu and whether the build had already put it there. */
interface AttachedStrip {
  strip: HTMLElement;
  prerendered: boolean;
}

/** The strip next to the menu: the one the build left, or a fresh copy after the menu. */
const attachedStrip = (nav: HTMLElement, placement: StripPlacement): AttachedStrip | null => {
  const prerendered = nav.parentElement?.querySelector<HTMLElement>(':scope > .course-route');
  if (!prerendered)
    nav.insertAdjacentHTML('afterend', currentStrip(placement.steps, placement.stage));
  const candidate = prerendered ?? nav.nextElementSibling;
  return candidate instanceof HTMLElement
    ? { strip: candidate, prerendered: Boolean(prerendered) }
    : null;
};

/** The strip body again from freshly built HTML; a broken build leaves the old body in place. */
const redrawStrip = (strip: HTMLElement, doc: Document, placement: StripPlacement): void => {
  const template = doc.createElement('template');
  template.innerHTML = currentStrip(placement.steps, placement.stage);
  const next = template.content.firstElementChild;
  if (!(next instanceof HTMLElement)) return;
  Object.assign(strip, { innerHTML: next.innerHTML });
  syncContents(strip, doc);
};

const passedNow = (): ReadonlySet<string> => doneStages(loadProgress(safeStorage()).value);

const samePassed = (left: ReadonlySet<string>, right: ReadonlySet<string>): boolean =>
  left.size === right.size && [...left].every((id) => right.has(id));

/** Rerun onChange when a self-check changes the set of passed steps. */
const watchProgress = (onChange: () => void): void => {
  let passed = passedNow();
  subscribeProgress(() => {
    const now = passedNow();
    if (samePassed(passed, now)) return;
    passed = now;
    onChange();
  });
};

/** The steps of the course the page belongs to. */
const courseSteps = (course: string | undefined): RouteStep[] =>
  course === 'intent' ? STEPS_INTENT : STEPS;

/** The current step comes from body[data-stage]; the course map has no strip. */
export const mountStrip = (doc: Document): HTMLElement | null => {
  const steps = courseSteps(doc.body.dataset.course);
  const stage = pageStage(doc, steps);
  if (stage === undefined) return null;
  const placement = { steps, stage };
  const nav = doc.querySelector<HTMLElement>('[data-global-nav]');
  if (!nav) return null;
  const attached = attachedStrip(nav, placement);
  if (attached === null) return null;
  const { strip, prerendered } = attached;
  const redraw = (): void => {
    redrawStrip(strip, doc, placement);
  };
  syncContents(strip, doc);
  keepAnchorsClear(strip);
  // The build knows no marks, so only a reader with a finished self-check needs another drawing.
  if (prerendered && passedNow().size > 0) redraw();
  watchProgress(redraw);
  return strip;
};
