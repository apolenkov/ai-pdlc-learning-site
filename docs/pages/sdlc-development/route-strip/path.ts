// One route path for every lesson link: footer menu, strip arrows, last step link, film ending and finals.
import { routeLabel, type RouteStep } from './model.ts';
import { STEPS } from './steps.ts';

export type PathTarget = Readonly<{
  href: string;
  step?: RouteStep;
  /** Assembled labels such as the transition to the analysis course. */
  label?: string;
  optional?: boolean;
}>;

const INTENT_PREPARATION = 'Preparation for analysis';
const INTENT_STEP_ONE = 'I have Intent 1 — go to step 1';
const COURSE_MAP = 'Course map';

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

const intentTargets = (steps: readonly RouteStep[]): readonly PathTarget[] => {
  const preparation = steps.find((step) => step.id === '0');
  const firstStep = STEPS.find((step) => step.id === '1');
  const preparationHref = preparation?.href ?? 'p1-zachem.html';
  const targets: PathTarget[] = [
    {
      href: preparationHref,
      label: INTENT_PREPARATION,
      ...(preparation ? { step: preparation } : {}),
    },
  ];
  if (firstStep) targets.push({ href: firstStep.href, step: firstStep, label: INTENT_STEP_ONE });
  return targets;
};

const afterTargets = (steps: readonly RouteStep[], id: string): readonly PathTarget[] => {
  const next = nextStep(steps, id);
  const main = next ? [stepTarget(next)] : [];
  return [...main, ...branchesAfter(steps, id).map((branch) => stepTarget(branch, true))];
};

const fallbackTargets = (steps: readonly RouteStep[]): readonly PathTarget[] =>
  intentView(steps) ? [] : [{ href: 'index.html#course-map', label: COURSE_MAP }];

/** The main next target first, then optional branches or the second intent link. */
export const nextTargets = (steps: readonly RouteStep[], id: string): readonly PathTarget[] => {
  if (indexOf(steps, id) < 0) return [];
  if (id === 'i4' && intentView(steps)) return intentTargets(steps);
  const targets = afterTargets(steps, id);
  return targets.length > 0 ? targets : fallbackTargets(steps);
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
