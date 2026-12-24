import {
  COURSE_STAGES,
  PREPARATION,
  type StagePart,
  type StagePlace,
} from './course-map/course-stages.ts';
import { escapeHtml, PUBLIC_ROOT } from './navigation-html.ts';

/** Text of the stages list and of the switch between the two parts of a stage. */
const LABELS = {
  stages: 'Stages',
  learning: 'Learning',
  levels: 'Maturity level',
} as const;
const SWITCH_LABEL = 'Stage sections';

const PARTS: readonly StagePart[] = ['learning', 'levels'];

/** Every phrase of the stages list: the page dictionaries take only these shared phrases. */
export const STAGES_MENU_LABELS: readonly string[] = [
  ...new Set([
    ...Object.values(LABELS),
    ...[PREPARATION, ...COURSE_STAGES].flatMap(({ name, inside }) => [name, inside]),
  ]),
];

const link = (page: string): string => `href="${PUBLIC_ROOT}${page}"`;

const currentMark = (mark: StagePlace['mark'] | undefined): string =>
  mark === undefined ? '' : ` aria-current="${mark}"`;

const partMark = (
  place: StagePlace | undefined,
  stage: number,
  part: StagePart,
): StagePlace['mark'] | undefined =>
  place?.stage === stage && place.part === part ? place.mark : undefined;

/*
 * The button opens the list through the Popover API, so Escape, a click outside and the return of the
 * focus come from the browser. On a phone the common Menu button shows the same list in the page flow.
 * The language switch of the build looks for the first closing div of the menu: the list has none.
 */
const renderButton = (place: StagePlace | undefined): string =>
  `<button class="site-stages-open" type="button" popovertarget="site-stages" data-nav-item="stages"${place ? ' aria-current="true"' : ''}>${LABELS.stages}</button>`;

const renderPreparation = (place: StagePlace | undefined): string =>
  `<li><a class="site-stages__prep" ${link(PREPARATION.learning)}${currentMark(partMark(place, PREPARATION.number, 'learning'))}><b>${escapeHtml(PREPARATION.name)}</b><span>${PREPARATION.inside}</span></a></li>`;

/** The two links of a stage say the stage too: a list of links read aloud has no headings around it. */
const renderStage = (
  stage: (typeof COURSE_STAGES)[number],
  place: StagePlace | undefined,
): string => {
  const id = `menu-stage-${stage.number}`;
  const parts = PARTS.map(
    (part) =>
      `<a id="${id}-${part}" ${link(stage[part])}${currentMark(partMark(place, stage.number, part))} aria-labelledby="${id}-${part} ${id}">${LABELS[part]}</a>`,
  ).join('');
  const current = place?.stage === stage.number ? ' is-current' : '';
  return `<li class="site-stages__row${current}"><span class="site-stages__sign" aria-hidden="true">${stage.number}</span><span class="site-stages__title"><b id="${id}">${escapeHtml(stage.name)}</b><span>${stage.inside}</span></span><span class="site-stages__parts">${parts}</span></li>`;
};

/** The «Stages» item of the menu: its button and the list with both parts of each stage. */
export const renderStagesMenu = (place: StagePlace | undefined): string =>
  `${renderButton(place)}<ul class="site-stages" id="site-stages" popover role="list" aria-label="${LABELS.stages}">${renderPreparation(place)}${COURSE_STAGES.map((stage) => renderStage(stage, place)).join('')}</ul>`;

const renderAsideStage = (
  stage: (typeof COURSE_STAGES)[number],
  place: StagePlace | undefined,
): string =>
  `<li><a ${link(stage.learning)}${currentMark(partMark(place, stage.number, 'learning'))}>${escapeHtml(stage.name)}</a></li>`;

/** The column beside the page of a stage: the seven stages, as the contents stand beside a lesson. */
export const renderStageAside = (place: StagePlace | undefined): string =>
  `<nav class="stage-aside" aria-labelledby="stage-aside-title" data-pagefind-ignore><h2 id="stage-aside-title">${LABELS.stages}</h2><ol role="list">${COURSE_STAGES.map((stage) => renderAsideStage(stage, place)).join('')}</ol></nav>`;

/** The switch between the two parts of the page's stage; the preparation has one part and no switch. */
export const renderPartSwitch = (place: StagePlace | undefined): string => {
  const stage = COURSE_STAGES.find(({ number }) => number === place?.stage);
  if (!stage || !place) return '';
  const links = PARTS.map(
    (part) =>
      `<a ${link(stage[part])}${currentMark(partMark(place, stage.number, part))}>${LABELS[part]}</a>`,
  ).join('');
  // A lesson inside a course hides the switch on a phone: the course page above it keeps one.
  const lesson = place.mark === 'location' ? ' part-switch--lesson' : '';
  return `<nav class="part-switch${lesson}" aria-label="${SWITCH_LABEL}">${links}</nav>`;
};

/** The stage of a page as its built menu names it: the crumb line links to the learning page. */
export const stageLinkOf = (
  nav: string,
  { stage }: StagePlace,
): { label: string; href: string } => {
  const link = stage === 0 ? 'class="site-stages__prep"' : `id="menu-stage-${stage}-learning"`;
  const href = new RegExp(`<a ${link} href="([^"]*)"`, 'u').exec(nav)?.[1];
  const name = [PREPARATION, ...COURSE_STAGES].find(({ number }) => number === stage)?.name;
  if (href === undefined || name === undefined) throw new Error(`The menu has no stage ${stage}`);
  return { label: name, href };
};

/** The place as the built menu keeps it: `2 learning location`. */
export const placeMark = (place: StagePlace): string =>
  `${place.stage} ${place.part} ${place.mark}`;

export const parsePlaceMark = (value: string): StagePlace | undefined => {
  const [, stage, part, mark] = /^(\d) (learning|levels) (page|location)$/u.exec(value) ?? [];
  return stage !== undefined && (part === 'learning' || part === 'levels') && mark !== undefined
    ? { stage: Number(stage), part, mark: mark === 'page' ? 'page' : 'location' }
    : undefined;
};
