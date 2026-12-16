import type { RouteStep } from './model.ts';

const intentSteps = (steps: readonly RouteStep[]): RouteStep[] =>
  steps.filter((step) => step.course === 'intent');

/** The intent course view uses its own course map; the analysis view keeps the shared map. */
export const courseMapHref = (steps: readonly RouteStep[]): string =>
  intentSteps(steps).length ? 'intent.html#course-map' : 'index.html#course-map';

/** On the intent map the strip starts at step i1, not at shared preparation. */
export const startStep = (steps: readonly RouteStep[]): RouteStep => {
  const intent = intentSteps(steps);
  return intent[0] ?? steps[0]!;
};

/** The step to continue from on the map: none until a step of the shown course is passed. */
export const resumeStep = (
  steps: readonly RouteStep[],
  states: Readonly<Record<string, string>>,
): RouteStep | undefined => {
  const intent = intentSteps(steps);
  const course = intent.length ? intent : steps;
  return course.some((step) => states[step.id] === 'passed')
    ? course.find((step) => states[step.id] !== 'passed')
    : undefined;
};

/** When no map card is in view, continue from the first unpassed step of the current course. */
export const fallbackStep = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
): RouteStep | undefined => {
  const intent = intentSteps(steps);
  if (intent.length) return intent.find((step) => !done.has(step.id)) ?? intent[0]!;
  return steps.find((step) => !done.has(step.id)) ?? steps[0];
};
