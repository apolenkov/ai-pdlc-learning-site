import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };

/*
 * The one list of the course stages: the site menu, the landing, the maturity maps and the crumb line
 * read it, so a stage has the same name, order and two addresses everywhere.
 */

/** The two parts of a stage: its lessons and the levels a team compares itself with. */
export type StagePart = 'learning' | 'levels';

export type CourseStage = Readonly<{
  number: number;
  name: string;
  /** What the learning part holds, as the menu says it: 6a and 6b are one step; a test compares it with the route. */
  inside: string;
  /** Pages of the two parts, as output paths relative to the site root. */
  learning: string;
  levels: string;
  lessons: readonly string[];
}>;

/** Where a page stands: `stage` 0 is the preparation; `page` is the main page of the part. */
export type StagePlace = Readonly<{
  stage: number;
  part: StagePart;
  mark: 'page' | 'location';
}>;

const lessonFiles = (
  fits: (step: (typeof courseNames.route)[number]) => boolean,
): readonly string[] => {
  const guides: Readonly<Record<string, { file: string }>> = courseNames.guides;
  return courseNames.route
    .filter(fits)
    .flatMap(({ id }) => [
      id,
      ...courseNames.branches.filter((branch) => branch.of === id).map((branch) => branch.id),
    ])
    .map((id) => {
      const guide = guides[id];
      if (!guide) throw new Error(`Route step ${id} has no guide`);
      return `guides/${guide.file}`;
    });
};

/** A stage whose learning part is one page. */
const onePage = (learning: string): Pick<CourseStage, 'learning' | 'lessons'> => ({
  learning,
  lessons: [learning],
});

/** Shared lessons before the first stage; they have no maturity levels. */
export const PREPARATION: Omit<CourseStage, 'levels'> = {
  number: 0,
  name: courseNames.groups.prep,
  inside: '4 lessons',
  learning: 'guides/preparation.html',
  lessons: lessonFiles((step) => step.group === 'prep'),
};

/** The seven stages in order; the names are the ones of the course names file. */
const STAGE_PAGES: readonly Omit<CourseStage, 'number' | 'name'>[] = [
  {
    inside: '4 steps',
    learning: 'guides/intent.html',
    levels: 'intent-maturity-map.html',
    lessons: lessonFiles((step) => step.course === 'intent'),
  },
  {
    inside: '6 steps',
    learning: 'guides/index.html',
    levels: 'analysis-maturity-map.html',
    lessons: lessonFiles((step) => step.group === 'practice' && step.course === undefined),
  },
  {
    inside: '1 lesson',
    ...onePage('guides/a1-architecture.html'),
    levels: 'architecture-maturity-map.html',
  },
  {
    inside: '1 lesson',
    ...onePage('guides/d1-delivery.html'),
    levels: 'implementation-maturity-map.html',
  },
  { inside: '1 lesson', ...onePage('guides/t1-testing.html'), levels: 'testing-maturity-map.html' },
  { inside: '1 lesson', ...onePage('guides/r1-release.html'), levels: 'release-maturity-map.html' },
  {
    inside: '1 lesson',
    ...onePage('guides/o1-observation.html'),
    levels: 'observation-maturity-map.html',
  },
];

export const COURSE_STAGES: readonly CourseStage[] = STAGE_PAGES.map((stage, index) => {
  const name = courseNames.lifecycleStages[index];
  if (name === undefined) throw new Error(`Stage ${index + 1} has no name`);
  return { number: index + 1, name, ...stage };
});

/** The stage and part of a page; a page outside the stages (reference, examples) has none. */
export const placeOfPage = (page: string): StagePlace | undefined => {
  const levels = COURSE_STAGES.find((stage) => stage.levels === page);
  if (levels) return { stage: levels.number, part: 'levels', mark: 'page' };
  const stage = [PREPARATION, ...COURSE_STAGES].find(
    ({ learning, lessons }) => learning === page || lessons.includes(page),
  );
  return (
    stage && {
      stage: stage.number,
      part: 'learning',
      mark: stage.learning === page ? 'page' : 'location',
    }
  );
};
