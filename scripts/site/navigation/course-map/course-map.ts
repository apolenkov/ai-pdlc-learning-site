import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildRoute,
  type CoursePart,
  partOf,
  type RouteStep,
} from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import { isOnPages } from '../../../video/player/pages/films-off-pages.ts';
import { escapeHtml } from '../site-navigation-contract.ts';
import { COURSE_STAGES, PREPARATION } from './course-stages.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const NAMES = 'docs/pages/sdlc-development/course-names.json';
const INDEX = 'docs/pages/sdlc-development/guides/index.html';
export const MAP_START = '<!-- course-map:start -->';
export const MAP_END = '<!-- course-map:end -->';

interface Guide {
  title: string;
  short: string;
  gain: string;
  needs: string;
  file: string;
  oldFile: string;
  goal: string;
}
interface RouteEntry {
  id: string;
  code: string;
  number: string;
  group: string;
  course?: string;
}
interface Branch {
  id: string;
  code: string;
  number: string;
  branchOf: string;
  label: string;
  of: string;
}
interface Extra {
  id: string;
  code: string;
  after: string;
  title: string;
  short: string;
  href: string;
  gain: string;
  goal: string;
}
export interface CourseNames {
  courseTitle: string;
  courses?: Record<string, { title: string; page: string }>;
  route: RouteEntry[];
  branches: Branch[];
  extras: Extra[];
  groups: Record<string, string>;
  guides: Record<string, Guide>;
}

/** Guide id → manifest of its film, relative to the repository root. */
export const FILM_MANIFESTS: Record<string, string> = {
  '0': 'video/block-0/video-manifest.json',
  '0a': 'docs/pages/sdlc-development/guides/assets/video/video-manifest.json',
  sdd: 'video/block-sdd/video-manifest.json',
  '1': 'video/block-r1/video-manifest.json',
  '2': 'video/block-r2/video-manifest.json',
  '3': 'video/block-r3/video-manifest.json',
  '4-team': 'video/block-team/video-manifest.json',
  '3-star': 'video/block-r4/video-manifest.json',
  '4-new': 'video/block-r4new/video-manifest.json',
  '4-legacy': 'video/block-r4legacy/video-manifest.json',
  metarepo: 'video/block-p4/video-manifest.json',
  delivery: 'video/block-delivery/video-manifest.json',
  i1: 'video/block-i1/video-manifest.json',
  i2: 'video/block-i2/video-manifest.json',
  i3: 'video/block-i3/video-manifest.json',
  i4: 'video/block-i4/video-manifest.json',
};

/** Legacy code retained only for stable map anchors. */
export const codeOf = (names: CourseNames, id: string): string => {
  const code =
    names.route.find((entry) => entry.id === id)?.code ??
    names.branches.find((entry) => entry.id === id)?.code;
  if (!code) throw new Error(`course-names.json: ${id} is neither a route step nor a branch`);
  return code;
};

/** Page file of a guide, as written in course-names.json. */
export const pageOf = (names: CourseNames, id: string): string => names.guides[id]!.file;

const filmDuration = async (id: string, root: string): Promise<number | null> => {
  const path = FILM_MANIFESTS[id];
  if (!path || !isOnPages({ manifest: path })) return null;
  const manifest: unknown = JSON.parse(await readFile(resolve(root, path), 'utf8'));
  // A withdrawn film is not published: no minutes in the route strip.
  if (manifest && typeof manifest === 'object' && 'withdrawn' in manifest) return null;
  if (
    manifest &&
    typeof manifest === 'object' &&
    'duration' in manifest &&
    typeof manifest.duration === 'number'
  )
    return manifest.duration;
  if (id !== '0a') return null;
  const chapters: unknown = JSON.parse(
    await readFile(
      resolve(root, 'docs/pages/sdlc-development/guides/assets/video/block-0a.chapters.json'),
      'utf8',
    ),
  );
  assert.ok(Array.isArray(chapters), 'Film chapters must be an array');
  const values: unknown[] = chapters;
  const last = values.at(-1);
  if (last === undefined) return null;
  assert.ok(
    last && typeof last === 'object' && 'end' in last && typeof last.end === 'number',
    'Film chapter end',
  );
  return last.end;
};

/** Anchors of the sections the analysis page no longer has: each opens the step that now tells the same. */
const MOVED_ANCHORS: Readonly<Record<string, readonly string[]>> = {
  '3': ['specification-bridge-title'],
  '4-team': ['star-route-team-title'],
  '3-star': ['star-route-title'],
  '4-new': ['star-route-new-title'],
  '4-legacy': ['star-route-legacy-title'],
};

export const badge = (number: string): string =>
  `<span class="course-map__no">${escapeHtml(number)}</span>`;

const PASSED_MARK =
  '<span class="course-map__passed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg><span class="course-map__sr">Passed</span></span>';

/** Shown only on the row with `data-here`: the lesson the reader opened last. */
const HERE_MARK = '<p class="course-map__here">You stopped here</p>';

const breakableTitle = (title: string): string =>
  escapeHtml(title).replaceAll('\u2011&lt;wbr&gt;', '\u2011').replaceAll('\u2011', '\u2011<wbr>');

/** One lesson: its number, name, what it gives and what it needs. The number of a lesson is its place in the preparation. */
const stepItem = (names: CourseNames, step: RouteStep, number: string): string => {
  const guide = names.guides[step.id]!;
  const anchors = (MOVED_ANCHORS[step.id] ?? []).map((id) => `<span id="${id}"></span>`).join('');
  return `<li class="course-map__step" id="map-${escapeHtml(step.code)}" data-route-id="${escapeHtml(step.id)}"><span class="course-map__mark" aria-hidden="true">${badge(number)}</span><div class="course-map__body">${HERE_MARK}<h3><a href="${guide.file}">${breakableTitle(guide.title)}</a>${anchors}</h3><p class="course-map__gain">${escapeHtml(guide.gain)}</p></div><p class="course-map__needs"><b>You need</b> ${escapeHtml(guide.needs)}</p>${PASSED_MARK}</li>`;
};

const LIST_TITLES: Readonly<Record<CoursePart, string>> = {
  preparation: 'Lessons',
  intent: 'Steps',
  analysis: 'Steps',
};

/**
 * The list of one part of the course: only its own lessons, each once. It is built from `route` and
 * `branches`, so numbers and names cannot drift from the lesson pages.
 */
export const renderCourseMap = (names: CourseNames, part: CoursePart): string => {
  const steps = buildRoute(names, {}, part === 'intent' ? 'intent' : 'analysis').filter(
    (step) => partOf(step) === part,
  );
  const item = (step: RouteStep): string =>
    stepItem(names, step, step.number || String(steps.indexOf(step) + 1));
  const branches = steps.filter((step) => step.branchOf !== null);
  const choice = branches.length
    ? `<li class="course-map__branches"><p class="course-map__branch-note">Choose Step ${branches[0]!.branchOf} by your situation: a new product, an existing one, or both.</p><ol class="course-map__list" role="list">${branches.map(item).join('')}</ol></li>`
    : '';
  const own = steps.filter((step) => step.branchOf === null);
  return `${MAP_START}
<section class="course-map" id="course-map" aria-labelledby="course-map-title"><h2 id="course-map-title">${LIST_TITLES[part]}</h2><ol class="course-map__list" role="list">${own.map(item).join('')}${choice}</ol></section>
${MAP_END}`;
};

const hasStringFields = (value: unknown, fields: readonly string[]): boolean =>
  !!value &&
  typeof value === 'object' &&
  fields.every((field) => field in value && typeof Reflect.get(value, field) === 'string');

export const readCourseNames = async (root: string = ROOT): Promise<CourseNames> => {
  const names: unknown = JSON.parse(await readFile(resolve(root, NAMES), 'utf8'));
  assert.ok(names && typeof names === 'object', 'Course names must be an object');
  assert.ok(
    'courseTitle' in names && typeof names.courseTitle === 'string' && names.courseTitle.trim(),
    'Course title',
  );
  assert.ok('route' in names && Array.isArray(names.route), 'Course route');
  assert.ok('branches' in names && Array.isArray(names.branches), 'Course branches');
  assert.ok('extras' in names && Array.isArray(names.extras), 'Course extras');
  assert.ok('groups' in names && names.groups && typeof names.groups === 'object', 'Course groups');
  assert.ok('guides' in names && names.guides && typeof names.guides === 'object', 'Course guides');
  const route: unknown[] = names.route;
  const branches: unknown[] = names.branches;
  const extras: unknown[] = names.extras;
  const groups: [string, unknown][] = Object.entries(names.groups);
  const guides: [string, unknown][] = Object.entries(names.guides);
  assert.ok(
    route.every((entry): entry is RouteEntry =>
      hasStringFields(entry, ['id', 'code', 'number', 'group']),
    ),
  );
  assert.ok(
    branches.every((entry): entry is Branch =>
      hasStringFields(entry, ['id', 'code', 'number', 'branchOf', 'label', 'of']),
    ),
  );
  assert.ok(
    extras.every((entry): entry is Extra =>
      hasStringFields(entry, ['id', 'code', 'after', 'title', 'short', 'href', 'gain', 'goal']),
    ),
  );
  assert.ok(groups.every((entry): entry is [string, string] => typeof entry[1] === 'string'));
  assert.ok(
    guides.every((entry): entry is [string, Guide] =>
      hasStringFields(entry[1], ['title', 'short', 'gain', 'needs', 'file', 'oldFile', 'goal']),
    ),
  );
  if ('courses' in names) {
    const courses: unknown = names.courses;
    assert.ok(courses && typeof courses === 'object', 'Course pages must be an object');
    assert.ok(
      Object.values(courses).every((entry: unknown) => hasStringFields(entry, ['title', 'page'])),
      'Course pages need title and page',
    );
  }
  return {
    ...names,
    courseTitle: names.courseTitle,
    route,
    branches,
    extras,
    groups: Object.fromEntries(groups),
    guides: Object.fromEntries(guides),
  };
};

/** `node scripts/site/navigation/course-map/course-map.ts --write` writes the step lists of the course pages; the tests fail when either differs from the generated block. */
export const spliceCourseMap = (html: string, map: string, source: string = INDEX): string => {
  const start = html.indexOf(MAP_START);
  const end = html.indexOf(MAP_END);
  if (start < 0 || end < start)
    throw new Error(`${source}: place ${MAP_START} and ${MAP_END} where the map belongs`);
  return `${html.slice(0, start)}${map}${html.slice(end + MAP_END.length)}`;
};

export const ROUTE_STEPS = 'docs/pages/sdlc-development/guides/route-steps.json';
/** The stage of a lesson page, from the list the menu is made of. */
const menuStageOf = (page: string): string | undefined =>
  [PREPARATION, ...COURSE_STAGES].find((stage) => stage.lessons.includes(`guides/${page}`))?.name;

/** Include published intent film durations when generating the route strip. */
const INTENT_FILMS_RELEASED = true;

/** Build the route strip's step list. A null duration means the manifest supplies no running time. */
export const renderRouteSteps = async (
  names: CourseNames,
  root: string = ROOT,
  intentFilmsReleased: boolean = INTENT_FILMS_RELEASED,
): Promise<string> => {
  const ids = [...names.route.map((step) => step.id), ...names.branches.map((branch) => branch.id)];
  const unreleased = new Set(
    intentFilmsReleased
      ? []
      : names.route.filter((step) => step.course === 'intent').map((step) => step.id),
  );
  const seconds = Object.fromEntries(
    await Promise.all(
      ids.map(
        async (id) => [id, unreleased.has(id) ? null : await filmDuration(id, root)] as const,
      ),
    ),
  );
  const steps = buildRoute(names, seconds);
  for (const step of buildRoute(names, seconds, 'intent'))
    if (!steps.some((entry) => entry.id === step.id)) steps.push(step);
  const staged = steps.map((step) => {
    const stage = menuStageOf(step.href);
    return stage === undefined ? step : { ...step, stage };
  });
  return `${JSON.stringify(staged, null, 2)}\n`;
};

export const INTENT_INDEX = 'docs/pages/sdlc-development/guides/intent.html';
/**
 * The intent course map lives in its own generated part: the hand-written page has only
 * empty `course-map:start/end` markers, so it stays below the agent-size-guard limit; the build
 * splices this part in. Written by `course-map.ts --write`, never edited by hand.
 */
export const INTENT_MAP_PART = 'docs/pages/sdlc-development/guides/intent/course-map.html';
/** The pages with a list of steps and their generated parts. */
export const COURSE_MAP_PAGES: Readonly<
  Record<CoursePart, Readonly<{ page: string; part: string }>>
> = {
  preparation: {
    page: 'docs/pages/sdlc-development/guides/preparation.html',
    part: 'docs/pages/sdlc-development/guides/preparation/course-map.html',
  },
  intent: { page: INTENT_INDEX, part: INTENT_MAP_PART },
  analysis: { page: INDEX, part: 'docs/pages/sdlc-development/guides/index/course-map.html' },
};

/** The generated intent map part. */
export const readIntentMapPart = async (root: string = ROOT): Promise<string> =>
  readFile(resolve(root, INTENT_MAP_PART), 'utf8');

/** The intent page as the build publishes it: the hand-written page with its generated map spliced in. */
export const readIntentPageSource = async (root: string = ROOT): Promise<string> =>
  spliceCourseMap(
    await readFile(resolve(root, INTENT_INDEX), 'utf8'),
    await readIntentMapPart(root),
    INTENT_INDEX,
  );

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--write')) {
  const names = await readCourseNames();
  for (const name of ['preparation', 'intent', 'analysis'] as const) {
    const { page, part } = COURSE_MAP_PAGES[name];
    const shell = await readFile(resolve(ROOT, page), 'utf8');
    if (!shell.includes(MAP_START) || shell.indexOf(MAP_END) < shell.indexOf(MAP_START))
      throw new Error(`${page}: place ${MAP_START} and ${MAP_END} where the map belongs`);
    await mkdir(dirname(resolve(ROOT, part)), { recursive: true });
    await writeFile(resolve(ROOT, part), renderCourseMap(names, name));
  }
  await writeFile(resolve(ROOT, ROUTE_STEPS), await renderRouteSteps(names));
}
