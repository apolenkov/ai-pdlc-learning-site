// One route path for every lesson link: footer menu, strip arrows, last step link, film ending and finals.
import { routeLabel, type RouteStep } from './model.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';

export type PathTarget = Readonly<{
  href: string;
  step?: RouteStep;
  /** The name of a page that is not a lesson. */
  label?: string;
}>;

/** After the last lesson of the preparation: the page of the first stage. */
const FIRST_STAGE: PathTarget = { href: 'intent.html', label: 'Intent and plan' };
/** After the last lesson of the course: the stages on the home page. */
const STAGE_MAP: PathTarget = { href: '../index.html#sdlc', label: 'Stage map' };
const FIRST_ANALYSIS_STEP = '1';

const indexOf = (steps: readonly RouteStep[], id: string): number =>
  steps.findIndex((step) => step.id === id);

const intentView = (steps: readonly RouteStep[]): boolean =>
  steps.some((step) => step.course === 'intent');

/** Where the stage of intent ends: the way back from the first step of analysis. */
const intentEnd = (): RouteStep | undefined =>
  STEPS_INTENT.filter((step) => step.course === 'intent').at(-1);

export const previousStep = (steps: readonly RouteStep[], id: string): RouteStep | undefined => {
  const at = indexOf(steps, id);
  if (at < 0) return undefined;
  if (id === FIRST_ANALYSIS_STEP) return intentEnd();
  return steps
    .slice(0, at)
    .filter((step) => !step.branchOf)
    .at(-1);
};

export const nextStep = (steps: readonly RouteStep[], id: string): RouteStep | undefined => {
  const at = indexOf(steps, id);
  if (at < 0) return undefined;
  for (let index = at + 1; index < steps.length; index += 1) {
    const step = steps[index];
    if (step && !step.branchOf) return step;
  }
  return undefined;
};

/** The branches that leave the spine right after this lesson: the reader takes one of them next. */
export const branchesAfter = (steps: readonly RouteStep[], id: string): readonly RouteStep[] => {
  const at = indexOf(steps, id);
  const current = steps[at];
  if (!current || current.branchOf) return [];
  const branches: RouteStep[] = [];
  for (let index = at + 1; index < steps.length; index += 1) {
    const step = steps[index];
    if (!step?.branchOf) break;
    branches.push(step);
  }
  return branches;
};

const stepTarget = (step: RouteStep): PathTarget => ({ href: step.href, step });

/** After the last step of intent: the first step of analysis. */
const analysisStart = (): readonly PathTarget[] =>
  STEPS.filter((step) => step.id === FIRST_ANALYSIS_STEP).map(stepTarget);

/** Branches after a lesson are its next step, one of them by situation; the spine goes on after them. */
const afterTargets = (steps: readonly RouteStep[], id: string): readonly PathTarget[] => {
  const branches = branchesAfter(steps, id);
  if (branches.length > 0) return branches.map(stepTarget);
  const next = nextStep(steps, id);
  return next ? [stepTarget(next)] : [];
};

const isLastPreparation = (steps: readonly RouteStep[], id: string): boolean => {
  const step = steps[indexOf(steps, id)];
  const next = nextStep(steps, id);
  return step?.group === 'prep' && next?.group !== 'prep';
};

/** Where the way goes on: the first target is the one for a place that shows a single address. */
export const nextTargets = (steps: readonly RouteStep[], id: string): readonly PathTarget[] => {
  if (indexOf(steps, id) < 0) return [];
  if (isLastPreparation(steps, id)) return [FIRST_STAGE];
  const targets = afterTargets(steps, id);
  if (targets.length > 0) return targets;
  return intentView(steps) ? analysisStart() : [STAGE_MAP];
};

export const targetLabel = (target: PathTarget, short = true): string =>
  target.label ?? (target.step ? routeLabel(target.step, short) : target.href);

export const requiredSteps = (steps: readonly RouteStep[]): readonly RouteStep[] =>
  steps.filter((step) => step.required);

export const remainingRequired = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
): readonly RouteStep[] => requiredSteps(steps).filter((step) => !done.has(step.id));

export const allRequiredMarked = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
): boolean => {
  const required = requiredSteps(steps);
  return required.length > 0 && required.every((step) => done.has(step.id));
};
