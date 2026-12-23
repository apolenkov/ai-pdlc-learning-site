// The main button of the first screen: continue from the last open place of the course.
import { routeLabel, type RouteStep } from './model.ts';
import { nextTargets, type PathTarget, targetLabel } from './path.ts';
import { doneStages, type Place, type Progress } from './progress.ts';
import {
  loadProgress,
  safeStorage,
  type StorageArea,
  subscribeProgress,
} from './progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';

export type ContinueKind = 'analysis' | 'intent' | 'latest';

export type ContinueOptions = Readonly<{ store?: StorageArea | null }>;

export type ResolvedPlace = Readonly<{
  step: RouteStep;
  steps: readonly RouteStep[];
}>;

const pageKind = (doc: Document): ContinueKind => {
  if (doc.body.dataset.course === 'intent') return 'intent';
  return doc.getElementById('course-map') === null ? 'latest' : 'analysis';
};

const stepsFor = (kind: ContinueKind): readonly RouteStep[] | undefined => {
  if (kind === 'analysis') return STEPS;
  if (kind === 'intent') return STEPS_INTENT;
  return undefined;
};

const findPlace = (steps: readonly RouteStep[], stage: string): ResolvedPlace | undefined => {
  const step = steps.find((entry) => entry.id === stage);
  return step ? { step, steps } : undefined;
};

/** A place counts on a map only when its lesson belongs to that map's course; the landing takes any. */
export const resolvePlace = (
  place: Place | undefined,
  kind: ContinueKind,
): ResolvedPlace | undefined => {
  if (!place) return undefined;
  const steps = stepsFor(kind);
  if (steps) return findPlace(steps, place.stage);
  return findPlace(STEPS, place.stage) ?? findPlace(STEPS_INTENT, place.stage);
};

export const baseOf = (href: string): string => href.slice(0, href.lastIndexOf('/') + 1);

export const continueHref = (step: RouteStep, base: string, section?: Place['section']): string =>
  `${base}${step.href}${section ? `#${section.anchor}` : ''}`;

export const continueLabel = (step: RouteStep, section?: Place['section']): string =>
  section
    ? `Continue: ${routeLabel(step)}, section ${section.number}`
    : `Continue: ${routeLabel(step)}`;

export const nextTargetFor = (
  step: RouteStep,
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
): PathTarget | undefined => (done.has(step.id) ? nextTargets(steps, step.id)[0] : undefined);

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

type ContinueView = Readonly<{
  a: HTMLAnchorElement;
  h: Element | null;
  b: string;
  l: string;
  u: string;
  k: ContinueKind;
}>;

const updateContinue = (view: ContinueView, progress: Progress): void => {
  const resolved = resolvePlace(progress.place, view.k);
  if (!resolved) {
    setLabel(view.a, view.l);
    view.a.setAttribute('href', view.u);
    renderNext(view.h, view.b, undefined);
    return;
  }
  const section = progress.place?.section;
  setLabel(view.a, continueLabel(resolved.step, section));
  view.a.setAttribute('href', continueHref(resolved.step, view.b, section));
  const target = nextTargetFor(resolved.step, resolved.steps, doneStages(progress));
  renderNext(view.h, view.b, target);
};

export const mountContinue = (doc: Document, options: ContinueOptions = {}): void => {
  const anchor = doc.querySelector<HTMLAnchorElement>('[data-continue]');
  if (!anchor) return;
  const store = options.store === undefined ? safeStorage() : options.store;
  const href = anchor.getAttribute('href') ?? '';
  const view: ContinueView = {
    a: anchor,
    h: doc.querySelector('[data-continue-next]'),
    b: baseOf(href),
    l: anchor.textContent.trim(),
    u: href,
    k: pageKind(doc),
  };
  const update = (): void => {
    updateContinue(view, loadProgress(store).value);
  };
  subscribeProgress(update);
  update();
};
