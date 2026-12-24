// The main button of the first screen: continue from the last open place of the course.
import { type CoursePart, routeLabel, type RouteStep, stepUnits } from './model.ts';
import { branchesAfter, nextTargets, type PathTarget, targetLabel } from './path.ts';
import { doneStages, type Place, type Progress } from './progress/progress.ts';
import {
  loadProgress,
  safeStorage,
  type StorageArea,
  subscribeProgress,
} from './progress/progress-store.ts';
import { STEPS, STEPS_INTENT, stepsOfPart } from './steps.ts';

/** A page of one part continues its own lessons; the landing and the 404 page take any lesson. */
export type ContinueKind = CoursePart | 'latest';

export type ContinueOptions = Readonly<{ store?: StorageArea | null }>;

export type ResolvedPlace = Readonly<{
  step: RouteStep;
  steps: readonly RouteStep[];
}>;

const PARTS: readonly CoursePart[] = ['preparation', 'intent', 'analysis'];

const pageKind = (doc: Document): ContinueKind =>
  PARTS.find((part) => part === doc.body.dataset.course) ?? 'latest';

const findPlace = (steps: readonly RouteStep[], stage: string): ResolvedPlace | undefined => {
  const step = steps.find((entry) => entry.id === stage);
  return step ? { step, steps } : undefined;
};

/** A place counts on a page only when its lesson belongs to that page; the landing takes any. */
export const resolvePlace = (
  place: Place | undefined,
  kind: ContinueKind,
): ResolvedPlace | undefined => {
  if (!place) return undefined;
  if (kind !== 'latest') return findPlace(stepsOfPart(kind), place.stage);
  return findPlace(STEPS, place.stage) ?? findPlace(STEPS_INTENT, place.stage);
};

type Resume = ResolvedPlace & Readonly<{ section?: Place['section'] }>;

/** The first step not passed yet after the open one, or before it when the rest is done; 6a or 6b passes step 6. */
const nextOpenStep = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
  openId: string | undefined,
): RouteStep | undefined => {
  const left = stepUnits(steps)
    .filter((unit) => !unit.some((step) => done.has(step.id)))
    .flatMap((unit) => unit.slice(0, 1));
  const from = steps.findIndex((step) => step.id === openId);
  return left.find((step) => steps.indexOf(step) > from) ?? left[0];
};

/** On a page of one part: the open lesson until it is passed, then the first one left; nothing before the start. */
const resumePart = (
  open: Resume | undefined,
  done: ReadonlySet<string>,
  steps: readonly RouteStep[],
): Resume | undefined => {
  if (open && !done.has(open.step.id)) return open;
  if (!open && !steps.some((step) => done.has(step.id))) return undefined;
  const next = nextOpenStep(steps, done, open?.step.id);
  return next ? { step: next, steps } : open;
};

/** The lesson to go on with: the one opened last, or on a page of one part the first one not passed yet. */
export const resumePlace = (progress: Progress, kind: ContinueKind): Resume | undefined => {
  const here = resolvePlace(progress.place, kind);
  const open = here && { ...here, section: progress.place?.section };
  return kind === 'latest' ? open : resumePart(open, doneStages(progress), stepsOfPart(kind));
};

export const baseOf = (href: string): string => href.slice(0, href.lastIndexOf('/') + 1);

export const continueHref = (step: RouteStep, base: string, section?: Place['section']): string =>
  `${base}${step.href}${section ? `#${section.anchor}` : ''}`;

const CONTINUE_LABEL = 'Continue';

export const continueLabel = (step: RouteStep, section?: Place['section']): string => {
  if (!section) return `Continue: ${routeLabel(step)}`;
  if (section.anchor === 'lesson-check') return `Continue: ${routeLabel(step)}, self-check`;
  return `Continue: ${routeLabel(step)}, section ${section.number}`;
};

/** The lesson caption beside the main button: the lesson and, when present, its section. */
export const continueNote = (step: RouteStep, section?: Place['section']): string => {
  if (!section) return routeLabel(step);
  if (section.anchor === 'lesson-check') return `${routeLabel(step)}, self-check`;
  return `${routeLabel(step)}, section ${section.number}`;
};

/** After a passed lesson. A branch already passed stands for the choice: the way goes on from it. */
export const nextTargetFor = (
  step: RouteStep,
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
): PathTarget | undefined => {
  if (!done.has(step.id)) return undefined;
  const taken = branchesAfter(steps, step.id).find((branch) => done.has(branch.id));
  return nextTargets(steps, taken?.id ?? step.id)[0];
};

export const nextText = (target: PathTarget): string => `Next: ${targetLabel(target, false)}`;

const setLabel = (anchor: HTMLAnchorElement, text: string): void => {
  const node = anchor.firstChild;
  if (node) node.textContent = text;
};

const renderNext = (host: Element | null, base: string, target: PathTarget | undefined): void => {
  if (!host) return;
  const link = host.querySelector('a');
  if (!target) {
    link?.remove();
    return;
  }
  const anchor = link ?? host.ownerDocument.createElement('a');
  anchor.setAttribute('href', `${base}${target.href}`);
  anchor.textContent = nextText(target);
  if (!link) host.append(anchor);
};

const renderNote = (
  host: Element | null,
  base: string,
  content: Readonly<{ text: string; target: PathTarget | undefined }>,
): void => {
  if (host) {
    const caption = host.querySelector('[data-continue-caption]');
    if (!content.text) caption?.remove();
    else if (caption) caption.textContent = content.text;
    else {
      const span = host.ownerDocument.createElement('span');
      span.setAttribute('data-continue-caption', '');
      span.textContent = content.text;
      host.prepend(span);
    }
  }
  renderNext(host, base, content.target);
};

type ContinueView = Readonly<{
  anchor: HTMLAnchorElement;
  nextHost: Element | null;
  base: string;
  label: string;
  href: string;
  kind: ContinueKind;
}>;

const updateContinue = (view: ContinueView, progress: Progress): void => {
  const resolved = resumePlace(progress, view.kind);
  if (!resolved) {
    setLabel(view.anchor, view.label);
    view.anchor.setAttribute('href', view.href);
    view.anchor.removeAttribute('aria-label');
    renderNote(view.nextHost, view.base, { text: '', target: undefined });
    return;
  }
  const section = resolved.section;
  setLabel(view.anchor, CONTINUE_LABEL);
  view.anchor.setAttribute('aria-label', continueLabel(resolved.step, section));
  view.anchor.setAttribute('href', continueHref(resolved.step, view.base, section));
  // The way on runs over the whole route: a page of one part leads where the home page does.
  const route = resolvePlace({ stage: resolved.step.id, at: 0 }, 'latest')?.steps ?? resolved.steps;
  const target = nextTargetFor(resolved.step, route, doneStages(progress));
  renderNote(view.nextHost, view.base, {
    text: continueNote(resolved.step, section),
    target,
  });
};

export const mountContinue = (doc: Document, options: ContinueOptions = {}): void => {
  const anchor = doc.querySelector<HTMLAnchorElement>('[data-continue]');
  if (!anchor) return;
  const store = options.store === undefined ? safeStorage() : options.store;
  const href = anchor.getAttribute('href') ?? '';
  const view: ContinueView = {
    anchor,
    nextHost: doc.querySelector('[data-continue-next]'),
    base: baseOf(href),
    label: anchor.textContent.trim(),
    href,
    kind: pageKind(doc),
  };
  const update = (): void => {
    updateContinue(view, loadProgress(store).value);
  };
  subscribeProgress(update);
  update();
};
