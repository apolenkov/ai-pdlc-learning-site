// One route path for every lesson link: footer menu, strip arrows, last step link, film ending and finals.
import { routeLabel, type RouteStep } from './model.ts';
import { STEPS } from './steps.ts';

export type PathTarget = Readonly<{
  href: string;
  step?: RouteStep;
  /** The name of a page that is not a lesson. */
  label?: string;
  optional?: boolean;
}>;

/** After the last lesson of the preparation: the page of the first stage. */
const FIRST_STAGE: PathTarget = { href: 'intent.html', label: 'Intent and plan' };
/** After the last lesson of the course: the stages on the home page. */
const STAGE_MAP: PathTarget = { href: '../index.html#sdlc', label: 'Stage map' };

const indexOf = (steps: readonly RouteStep[], id: string): number =>
  steps.findIndex((step) => step.id === id);

const intentView = (steps: readonly RouteStep[]): boolean =>
  steps.some((step) => step.course === 'intent');

export const previousStep = (steps: readonly RouteStep[], id: string): RouteStep | undefined => {
  const at = indexOf(steps, id);
  if (at < 0) return undefined;
  for (let index = at - 1; index >= 0; index -= 1) {
    const step = steps[index];
    if (step && !step.branchOf) return step;
  }
  return undefined;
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

/** Optional branches that leave the spine right after this lesson. */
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

const stepTarget = (step: RouteStep, optional = false): PathTarget => ({
  href: step.href,
  step,
  ...(optional ? { optional: true } : {}),
});

/** After the last step of intent: the first step of analysis. */
const analysisStart = (): readonly PathTarget[] =>
  STEPS.filter((step) => step.id === '1').map((step) => stepTarget(step));

const afterTargets = (steps: readonly RouteStep[], id: string): readonly PathTarget[] => {
  const next = nextStep(steps, id);
  const main = next ? [stepTarget(next)] : [];
  return [...main, ...branchesAfter(steps, id).map((branch) => stepTarget(branch, true))];
};

const isLastPreparation = (steps: readonly RouteStep[], id: string): boolean => {
  const step = steps[indexOf(steps, id)];
  const next = nextStep(steps, id);
  return step?.group === 'prep' && next?.group !== 'prep';
};

/** The main next target first, then optional branches. */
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
