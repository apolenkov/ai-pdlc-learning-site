// Course route for the sticky strip: steps in reading order, their state and film minutes. Pure data, no DOM.

export type Group = 'prep' | 'practice' | 'after' | 'check';
/** Second course of the registry; entries without it are shared preparation or the analysis course. */
export type CourseId = 'analysis' | 'intent';
export interface RouteStep {
  id: string;
  code: string;
  number: string;
  group: Group;
  title: string;
  href: string;
  seconds: number | null;
  branchOf: string | null;
  course?: string;
  /** The stage as the menu names it; the generated route data carries it for the strip. */
  stage?: string;
  /** Required lessons complete the course; optional ones add to it. Computed from the step, never stored by hand. */
  required: boolean;
}
type StepState = 'passed' | 'current' | 'ahead';
interface Names {
  route: { id: string; code: string; number: string; group: string; course?: string }[];
  branches: { id: string; of: string; code: string; number: string; branchOf: string }[];
  guides: Record<string, { short: string; file: string }>;
}

/** The pages of the course that show their own steps; every other stage is one lesson. */
export type CoursePart = 'preparation' | 'intent' | 'analysis';

/** The part of the course a step belongs to: a page, the strip and the counts show only its steps. */
export const partOf = (step: Pick<RouteStep, 'id' | 'group' | 'course'>): string => {
  if (step.group === 'prep') return 'preparation';
  if (step.course === 'intent') return 'intent';
  return step.group === 'practice' ? 'analysis' : step.id;
};

/** Steps as a reader counts them: the branches of one step are one unit, passed by either branch. */
export const stepUnits = <Step extends Pick<RouteStep, 'id' | 'branchOf'>>(
  steps: readonly Step[],
): Step[][] => {
  const units = new Map<string, Step[]>();
  for (const step of steps) {
    const key = step.branchOf === null ? step.id : `branch-${step.branchOf}`;
    units.set(key, [...(units.get(key) ?? []), step]);
  }
  return [...units.values()];
};

/** Passed and all steps of a part: 6a or 6b passes step 6. */
export const countUnits = (
  steps: readonly RouteStep[],
  done: ReadonlySet<string>,
): Readonly<{ passed: number; total: number }> => {
  const units = stepUnits(steps);
  return {
    passed: units.filter((unit) => unit.some((step) => done.has(step.id))).length,
    total: units.length,
  };
};

/** Steps of one course view: preparation is shared, other steps keep their own course. */
export const inCourse = (entry: { group: string; course?: string }, courseId: CourseId): boolean =>
  entry.course === 'intent'
    ? courseId === 'intent'
    : entry.group === 'prep' || courseId === 'analysis';

export { GROUP_WORDS, groupWord, routeLabel, stepRefLabel } from '../guides/renderer/common.ts';

export const routeTotal = (steps: readonly RouteStep[]): number =>
  Math.max(
    0,
    ...steps.filter((step) => step.number).map((step) => Number.parseInt(step.number, 10)),
  );

export const asGroup = (group: string): Group => {
  if (group === 'prep' || group === 'practice' || group === 'after' || group === 'check')
    return group;
  throw new Error(`Unknown route group: ${group}`);
};

export const buildRoute = (
  names: Names,
  durations: Record<string, number | null>,
  courseId: CourseId = 'analysis',
): RouteStep[] => {
  const step = (
    id: string,
    code: string,
    number: string,
    group: Group,
    branchOf: string | null,
    course?: string,
  ): RouteStep => ({
    id,
    code,
    number,
    group,
    title: names.guides[id]!.short,
    href: names.guides[id]!.file,
    seconds: durations[id] ?? null,
    branchOf,
    ...(course ? { course } : {}),
    required: group !== 'prep' && branchOf === null,
  });
  return names.route
    .filter((entry) => inCourse(entry, courseId))
    .flatMap((entry) => [
      step(entry.id, entry.code, entry.number, asGroup(entry.group), null, entry.course),
      ...names.branches
        .filter((branch) => branch.of === entry.id)
        .map((branch) =>
          step(branch.id, branch.code, branch.number, asGroup(entry.group), branch.branchOf),
        ),
    ]);
};

/** Passed = all the lesson's current self-checks are marked; position on the route gives no state. */
export const routeState = (
  steps: RouteStep[],
  currentId: string | null,
  done: ReadonlySet<string>,
) => {
  const current = steps.find((step) => step.id === currentId);
  const states: Record<string, StepState> = {};
  let passedSeconds = 0;
  let leftSeconds = 0;
  steps.forEach((step) => {
    const passed = done.has(step.id);
    states[step.id] = step === current ? 'current' : passed ? 'passed' : 'ahead';
    if (passed) passedSeconds += step.seconds ?? 0;
    else if (step.required) leftSeconds += step.seconds ?? 0;
  });
  return { states, done, group: current?.group ?? null, passedSeconds, leftSeconds };
};

export const minuteCount = (seconds: number): number => Math.ceil(seconds / 60);

export const minutes = (seconds: number): string => `≈ ${minuteCount(seconds)} min`;
