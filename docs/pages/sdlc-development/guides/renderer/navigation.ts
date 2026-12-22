import routeSteps from '../route-steps.json' with { type: 'json' };
import courseNames from '../../course-names.json' with { type: 'json' };
import type { GuideId, LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { guideInfo, routeLabel } from './common.ts';
import { escapeAttribute } from './html-text.ts';

const stageHref = (stageId: string) => guideInfo(stageId).file;
const routeStages = routeSteps;
const entryCourse = (entry: { course?: string }): string | undefined => entry.course;
/** Previous step inside each course: preparation is shared, practice steps keep their own course. */
const prevIn = (ids: readonly string[]): Record<string, string | null> =>
  Object.fromEntries(ids.map((id, index) => [id, ids[index - 1] ?? null]));
const routePrev: Record<string, string | null> = {
  ...prevIn(
    courseNames.route.filter((entry) => entryCourse(entry) !== 'intent').map((entry) => entry.id),
  ),
  ...prevIn(
    courseNames.route
      .filter((entry) => entry.group === 'prep' || entryCourse(entry) === 'intent')
      .map((entry) => entry.id),
  ),
  ...Object.fromEntries(courseNames.branches.map((branch) => [branch.id, branch.of])),
};
const routeById = (stageId: string | null | undefined) =>
  routeStages.find((entry) => entry.id === stageId);
const labelOf = (stageId: string, short = true): string => {
  const step = routeById(stageId);
  if (!step) throw new Error(`Unknown course step: ${stageId}`);
  return routeLabel(step, short);
};
/** The link that leads on from the lesson: the next step, a branch of it or the page the course ends on. */
const nextLinks = (id: GuideId, stage: LearnerGuide): { href: string; text: string }[] => {
  const branches = courseNames.branches.filter((branch) => branch.of === id);
  if (branches.length)
    return branches.map((branch) => ({
      href: stageHref(branch.id),
      text: `${labelOf(branch.id)} →`,
    }));
  const currentIndex = routeStages.findIndex((entry) => entry.id === id);
  const following = routeStages[currentIndex + 1];
  const nextId =
    stage.next ?? (following?.group === 'check' && !following.course ? following.id : null);
  if (nextId) {
    const entry = routeById(nextId)!;
    // Intent guide titles are bare: the course name comes from the route entry, as in the strip.
    const course = entryCourse(entry);
    const label = routeLabel(
      {
        number: entry.number,
        group: entry.group,
        title: guideInfo(nextId).title,
        ...(course === undefined ? {} : { course }),
      },
      true,
    );
    return [{ href: stageHref(nextId), text: `${label} →` }];
  }
  return id === 'observation'
    ? [{ href: 'index.html#course-map', text: 'Карта курса →' }]
    : [
        {
          href: '../examples/credit-calculator.html',
          text: 'Открыть исходную версию калькулятора →',
        },
      ];
};

/** Links of the lesson footer after «back to the route»: the previous step and the way on. */
export const renderFooterLinks = (id: GuideId, stage: LearnerGuide): string => {
  const prevStage = routeById(routePrev[id]);
  const previous = prevStage
    ? `<a class="footer-nav__prev" id="prev-stage" rel="prev" href="${escapeAttribute(stageHref(prevStage.id))}">← ${escapeAttribute(routeLabel(prevStage, true))}</a>`
    : '';
  const next = nextLinks(id, stage)
    .map(
      ({ href, text }, index) =>
        `<a${index === 0 ? ' id="next-stage"' : ''} href="${escapeAttribute(href)}">${escapeAttribute(text)}</a>`,
    )
    .join('');
  return previous + next;
};
