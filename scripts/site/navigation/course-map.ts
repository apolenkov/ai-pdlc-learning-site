import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildRoute,
  type CourseId,
  inCourse,
  routeLabel,
} from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { escapeHtml } from './site-navigation-contract.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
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
  audience: string;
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
  audience: string;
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
  /** Extra of SDD preparation: its manifest appears with the film, so the map shows no film row until then. */
  dark: 'video/block-dark-factory/video-manifest.json',
  /** Intent course steps: the manifest appears with the film, so the map shows no row until the upload and fetch land. */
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

export const formatDuration = (seconds: number): string => {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

const filmDuration = async (id: string, root: string, optional = false): Promise<number | null> => {
  // No manifest yet (intent films land later): the map shows no film row, like the optional extra.
  const path = FILM_MANIFESTS[id];
  if (!path) return null;
  const text = await readFile(resolve(root, path), 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (optional && error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (text === undefined) return null;
  const manifest: unknown = JSON.parse(text);
  // A withdrawn film is not published: no film row on the map and no minutes in the route strip.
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

interface MapItem {
  code: string;
  number: string;
  routeId: string;
  title: string;
  href: string;
  gain: string;
  /**
   * An extra continues its guide: it names that guide instead of "Before this" and has no "Need"
   * line.
   */
  needs: string | null;
  audience: string;
  previous: string | null;
  duration: number | null;
  film?: string;
  extraId?: string;
  modifier?: string | undefined;
}

export const badge = (number: string): string =>
  `<span class="course-map__no">${escapeHtml(number)}</span>`;

const ICON_DRAWINGS: Readonly<Record<string, string>> = {
  '0': '<path d="M9 18h6m-5 4h4m-5-8a6 6 0 1 1 6 0c-1 1-1 2-1 4h-4c0-2 0-3-1-4Z"/>',
  '0a': '<path d="M6 3v12m12-6a9 9 0 0 1-9 9"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/>',
  sdd: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h8"/>',
  extra: '<path d="M12 5v14M5 12h14"/>',
  metarepo:
    '<rect x="8" y="2" width="8" height="6" rx="1"/><path d="M12 8v5M5 16v-3h14v3"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/>',
  architecture: '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>',
  testing:
    '<path d="M9 3h6M10 3v6l-5 8a2 2 0 0 0 2 4h10a2 2 0 0 0 2-4l-5-8V3"/><path d="m9 15 2 2 4-4"/>',
  release:
    '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  observation: '<path d="M3 12h4l2-7 4 14 2-7h6"/>',
};

const markerOf = (number: string, iconId: string): string => {
  const content =
    number.length > 0
      ? badge(number)
      : `<svg class="course-map__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_DRAWINGS[iconId] ?? ICON_DRAWINGS.sdd}</svg>`;
  return `<span class="course-map__mark" aria-hidden="true">${content}</span>`;
};

const PASSED_MARK =
  '<span class="course-map__passed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg><span class="course-map__sr">Passed</span></span>';

const filmRow = (item: MapItem): string => {
  if (item.duration === null || !item.film) return '';
  const key = item.extraId ? `guides/${item.film}#${item.extraId}` : `guides/${item.film}`;
  const anchor = `${item.film}#lesson-video${item.extraId ? `-${item.extraId}` : ''}`;
  return `<li data-film="${key}" hidden><span>Video</span><a href="${anchor}">${formatDuration(item.duration)}</a></li>`;
};

const stepFacts = (item: MapItem): string => {
  const before = item.previous
    ? `<span class="course-map__before"><span>${item.needs === null ? 'Continue the guide' : 'Before this'}</span> ${escapeHtml(item.previous)}</span>`
    : '';
  const audience = `<span class="course-map__audience"><b>Who this is for</b> ${escapeHtml(item.audience)}</span>`;
  return `<p class="course-map__who">${before}${audience}</p>`;
};

const stepMeta = (item: MapItem): string => {
  const film = filmRow(item);
  const films = film ? `<ul class="course-map__films">${film}</ul>` : '';
  const needs =
    item.needs === null
      ? ''
      : `<p class="course-map__needs"><b>You need</b> ${escapeHtml(item.needs)}</p>`;
  return `<div class="course-map__meta">${films}${needs}</div>`;
};

const breakableTitle = (title: string): string =>
  escapeHtml(title).replaceAll('\u2011&lt;wbr&gt;', '\u2011').replaceAll('\u2011', '\u2011<wbr>');

const stepItem = (item: MapItem): string => {
  assert.ok(item.audience.trim(), `Course map: empty audience for ${item.code}`);
  const modifier = item.modifier ? ` course-map__step--${item.modifier}` : '';
  const kind = item.modifier === 'extra' ? '<p class="course-map__kind">Additional guide</p>' : '';
  const iconId = item.extraId ? 'extra' : item.routeId;
  return `<li class="course-map__step${modifier}" id="map-${escapeHtml(item.code)}" data-route-id="${escapeHtml(item.routeId)}">${markerOf(item.number, iconId)}<div class="course-map__body">${kind}<h4><a href="${item.href}">${breakableTitle(item.title)}</a></h4><p class="course-map__gain">${escapeHtml(item.gain)}</p>${stepFacts(item)}</div>${stepMeta(item)}${PASSED_MARK}</li>`;
};

/** The map names a film only where the player is embedded: addGuideVideo reveals the line of its page with the mp4 for the hover preview, so a build without the mp4 keeps it hidden. */
export const revealCourseMapFilm = (html: string, page: string, src: string): string =>
  html.replace(`<li data-film="${page}" hidden>`, `<li data-film="${page}" data-src="${src}">`);

/**
 * The "Course map" block: built only from `route`, `branches` and `extras`, so numbers and names
 * cannot drift from the page plates.
 */
export const renderCourseMap = async (
  names: CourseNames,
  root: string = ROOT,
  courseId: CourseId = 'analysis',
): Promise<string> => {
  const entries = names.route.filter((entry) => inCourse(entry, courseId));
  const route = buildRoute(names, {}, courseId);
  const stepOf = (id: string) => route.find((step) => step.id === id)!;
  const before = (id: string): string | null => {
    if (id === 'i1')
      return 'preparation: “Markdown, Git, and GitLab”; SDD and the meta-repository are optional';
    const index = entries.findIndex((entry) => entry.id === id);
    const branch = names.branches.find((entry) => entry.id === id);
    const prevId = branch?.of ?? entries[index - 1]?.id;
    return prevId ? routeLabel(stepOf(prevId), true) : null;
  };
  const guideItem = async (id: string, modifier?: string): Promise<string> =>
    stepItem({
      code: codeOf(names, id),
      number: stepOf(id).number,
      routeId: id,
      title: names.guides[id]!.title,
      href: pageOf(names, id),
      gain: names.guides[id]!.gain,
      needs: names.guides[id]!.needs,
      audience: names.guides[id]!.audience,
      previous: before(id),
      duration: await filmDuration(id, root),
      film: pageOf(names, id),
      modifier,
    });
  const groups = [...new Set(entries.map((entry) => entry.group))];
  const blocks: string[] = [];
  for (const group of groups) {
    const items: string[] = [];
    for (const entry of entries.filter((item) => item.group === group)) {
      items.push(await guideItem(entry.id));
      for (const extra of names.extras.filter((item) => item.after === entry.id)) {
        items.push(
          stepItem({
            code: extra.code,
            number: '',
            routeId: entry.id,
            title: extra.title,
            href: extra.href,
            gain: extra.gain,
            needs: null,
            audience: extra.audience,
            previous: routeLabel(stepOf(entry.id), true),
            duration: await filmDuration(extra.id, root, true),
            film: extra.href.split('#')[0]!,
            extraId: extra.id,
            modifier: 'extra',
          }),
        );
      }
      const branches = names.branches.filter((item) => item.of === entry.id);
      if (branches.length) {
        const nested: string[] = [];
        for (const branch of branches) nested.push(await guideItem(branch.id, 'branch'));
        items.push(
          `<li class="course-map__branches"><p class="course-map__branch-note">Step ${stepOf(branches[0]!.id).branchOf} branches after Step ${stepOf(entry.id).number}. Choose the path that fits: “new product,” “existing product,” or both.</p><ol class="course-map__list course-map__list--branches" role="list">${nested.join('')}</ol></li>`,
        );
      }
    }
    blocks.push(
      `<div class="course-map__group"><h3>${escapeHtml(names.groups[group]!)}</h3><ol class="course-map__list" role="list">${items.join('')}</ol></div>`,
    );
  }
  const lead =
    courseId === 'intent'
      ? 'After “Markdown, Git, and GitLab”, you can go to step 1. In four steps, you will describe the problem, the effect, and the boundaries, draw up a plan, and submit it for review and approval.'
      : 'Preparation: 4 guides and an optional guide on the factory. Steps 1–7, with paths 6a and 6b.';
  return `${MAP_START}
<section class="course-map" id="course-map" aria-labelledby="course-map-title"><div class="course-map__intro"><span aria-hidden="true"></span><div><h2 id="course-map-title">Course map</h2><p class="course-map__lead">${lead}</p></div></div>${blocks.join('')}</section>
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
      hasStringFields(entry, [
        'id',
        'code',
        'after',
        'title',
        'short',
        'href',
        'gain',
        'goal',
        'audience',
      ]),
    ),
  );
  assert.ok(groups.every((entry): entry is [string, string] => typeof entry[1] === 'string'));
  assert.ok(
    guides.every((entry): entry is [string, Guide] =>
      hasStringFields(entry[1], [
        'title',
        'short',
        'gain',
        'needs',
        'file',
        'oldFile',
        'goal',
        'audience',
      ]),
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

/** `node scripts/site/navigation/course-map.ts --write` writes the analysis and intent map parts; the tests fail when either differs from the generated block. */
export const spliceCourseMap = (html: string, map: string, source: string = INDEX): string => {
  const start = html.indexOf(MAP_START);
  const end = html.indexOf(MAP_END);
  if (start < 0 || end < start)
    throw new Error(`${source}: place ${MAP_START} and ${MAP_END} where the map belongs`);
  return `${html.slice(0, start)}${map}${html.slice(end + MAP_END.length)}`;
};

export const ROUTE_STEPS = 'docs/pages/sdlc-development/guides/route-steps.json';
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
  return `${JSON.stringify(steps, null, 2)}\n`;
};

export const INTENT_INDEX = 'docs/pages/sdlc-development/guides/intent.html';
/**
 * The intent course map lives in its own generated part: the hand-written page has only
 * empty `course-map:start/end` markers, so it stays below the agent-size-guard limit; the build
 * splices this part in. Written by `course-map.ts --write`, never edited by hand.
 */
export const INTENT_MAP_PART = 'docs/pages/sdlc-development/guides/intent/course-map.html';
/** The generated analysis map part of guides/index.html, spliced in like the intent map. */
const INDEX_MAP_PART = 'docs/pages/sdlc-development/guides/index/course-map.html';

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
  for (const page of [INDEX, INTENT_INDEX]) {
    const shell = await readFile(resolve(ROOT, page), 'utf8');
    if (!shell.includes(MAP_START) || shell.indexOf(MAP_END) < shell.indexOf(MAP_START))
      throw new Error(`${page}: place ${MAP_START} and ${MAP_END} where the map belongs`);
  }
  await writeFile(resolve(ROOT, INDEX_MAP_PART), await renderCourseMap(names));
  await writeFile(resolve(ROOT, INTENT_MAP_PART), await renderCourseMap(names, ROOT, 'intent'));
  await writeFile(resolve(ROOT, ROUTE_STEPS), await renderRouteSteps(names));
}
