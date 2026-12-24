import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test, { type TestContext } from 'node:test';

import {
  badge,
  codeOf,
  type CourseNames,
  FILM_MANIFESTS,
  MAP_END,
  MAP_START,
  pageOf,
  readCourseNames,
  renderCourseMap,
  renderRouteSteps,
  spliceCourseMap,
} from './course-map.ts';

const guide = (key: string, file: string) => ({
  title: `T${key}`,
  short: `S${key}`,
  gain: `G${key}`,
  needs: `N${key}`,
  file,
  oldFile: `old-${file}`,
  goal: `goal${key}`,
});

const names: CourseNames = {
  courseTitle: 'Учебный маршрут',
  route: [
    { id: '0', code: 'П1', group: 'prep', number: '' },
    { id: '1', code: 'С1', group: 'practice', number: '1' },
    { id: 'delivery', code: 'Д1', group: 'after', number: '3' },
    { id: 'i1', code: 'И1', group: 'practice', number: '1', course: 'intent' },
  ],
  branches: [{ id: '4-new', code: 'С1а', label: 'new', of: '1', number: '2а', branchOf: '2' }],
  extras: [
    {
      id: 'dark',
      code: 'П1+',
      after: '0',
      title: 'Extra <T>',
      short: 'ES',
      href: 'extra.html#dark',
      gain: 'EG',
      goal: 'goaldark',
    },
  ],
  groups: { prep: 'Подготовка', practice: 'Практика & тесты' },
  guides: {
    '0': guide('0', 'g0.html'),
    '1': guide('1', 'g1.html'),
    '4-new': guide('4n', 'g4n.html'),
    delivery: guide('d', 'gd.html'),
    i1: guide('i1', 'gi1.html'),
  },
};

const filmRoot = async (t: TestContext, films: Record<string, unknown>) => {
  const root = await mkdtemp(join(tmpdir(), 'course-map-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const [path, body] of Object.entries(films)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), JSON.stringify(body));
  }
  return root;
};

const manifests = {
  'video/block-0/video-manifest.json': { duration: 187 },
  'video/block-r1/video-manifest.json': { duration: 65 },
  'video/block-r4new/video-manifest.json': { duration: 61.5 },
  'video/block-delivery/video-manifest.json': { duration: 90 },
  'video/block-i1/video-manifest.json': { duration: 45 },
};

const PASSED =
  '<span class="course-map__passed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg><span class="course-map__sr">Пройден</span></span>';

type FixtureStep = Readonly<{
  code: string;
  number: string;
  id: string;
  key: string;
  anchor?: string;
}>;

const step = ({ code, number, id, key, anchor = '' }: FixtureStep): string =>
  `<li class="course-map__step" id="map-${code}" data-route-id="${id}"><span class="course-map__mark" aria-hidden="true"><span class="course-map__no">${number}</span></span><div class="course-map__body"><p class="course-map__here">Вы остановились здесь</p><h3><a href="g${key}.html">T${key}</a>${anchor}</h3><p class="course-map__gain">G${key}</p></div><p class="course-map__needs"><b>Нужно</b> N${key}</p>${PASSED}</li>`;

const list = (title: string, rows: string): string =>
  `${MAP_START}\n<section class="course-map" id="course-map" aria-labelledby="course-map-title"><h2 id="course-map-title">${title}</h2><ol class="course-map__list" role="list">${rows}</ol></section>\n${MAP_END}`;

const expectedFilmDirs: Record<string, string> = {
  '0': 'video/block-0',
  '0a': 'docs/pages/sdlc-development/guides/assets/video',
  sdd: 'video/block-sdd',
  '1': 'video/block-r1',
  '2': 'video/block-r2',
  '3': 'video/block-r3',
  '4-team': 'video/block-team',
  '3-star': 'video/block-r4',
  '4-new': 'video/block-r4new',
  '4-legacy': 'video/block-r4legacy',
  metarepo: 'video/block-p4',
  delivery: 'video/block-delivery',
  i1: 'video/block-i1',
  i2: 'video/block-i2',
  i3: 'video/block-i3',
  i4: 'video/block-i4',
};

await test('every guide id points at its own film manifest', () => {
  assert.deepEqual(
    FILM_MANIFESTS,
    Object.fromEntries(
      Object.entries(expectedFilmDirs).map(([id, dir]) => [id, `${dir}/video-manifest.json`]),
    ),
  );
});

await test('codeOf resolves route steps and branches and rejects unknown ids; pageOf reads the guide file', () => {
  assert.equal(codeOf(names, '1'), 'С1');
  assert.equal(codeOf(names, '4-new'), 'С1а');
  assert.throws(
    () => codeOf(names, 'nope'),
    /course-names\.json: nope is neither a route step nor a branch/u,
  );
  assert.equal(pageOf(names, '4-new'), 'g4n.html');
});

await test('spliceCourseMap replaces the block between the markers and keeps the page around it', () => {
  const html = `<p>before</p>${MAP_START}old${MAP_END}<p>after</p>`;
  assert.equal(
    spliceCourseMap(html, `${MAP_START}new${MAP_END}`),
    `<p>before</p>${MAP_START}new${MAP_END}<p>after</p>`,
  );
  assert.throws(() => spliceCourseMap('<p>no markers</p>', 'x'), /place .* where the map belongs/u);
  assert.throws(() => spliceCourseMap(`${MAP_START} only start`, 'x'), /where the map belongs/u);
  assert.throws(() => spliceCourseMap(`${MAP_END}${MAP_START}`, 'x'), /where the map belongs/u);
});

await test('the preparation list has only its lessons, numbered by their place', () => {
  assert.equal(
    renderCourseMap(names, 'preparation'),
    list('Уроки', step({ code: 'П1', number: '1', id: '0', key: '0' })),
  );
});

await test('the analysis list has its steps and the choice of Step 2 in one row, no preparation and no later stage', () => {
  assert.equal(
    renderCourseMap(names, 'analysis'),
    list(
      'Шаги',
      step({ code: 'С1', number: '1', id: '1', key: '1' }) +
        '<li class="course-map__branches"><p class="course-map__branch-note">Шаг 2 выберите по ситуации: новый продукт, уже существующий или оба.</p><ol class="course-map__list" role="list">' +
        step({
          code: 'С1а',
          number: '2а',
          id: '4-new',
          key: '4n',
          anchor: '<span id="star-route-new-title"></span>',
        }) +
        '</ol></li>',
    ),
  );
});

await test('the intent list has only the steps of its course and no choice of a branch', () => {
  assert.equal(
    renderCourseMap(names, 'intent'),
    list('Шаги', step({ code: 'И1', number: '1', id: 'i1', key: 'i1' })),
  );
});

/** Shows every film while one test runs: the lengths of the films off the pages are left out otherwise. */
const showFilms = (t: TestContext): void => {
  process.env.FILMS_ON_PAGES = 'all';
  t.after(() => {
    delete process.env.FILMS_ON_PAGES;
  });
};

/** Film seconds of every step, as the route strip gets them. */
const routeSeconds = async (source: CourseNames, root: string): Promise<Map<string, unknown>> => {
  const route: unknown = JSON.parse(await renderRouteSteps(source, root));
  assert.ok(Array.isArray(route));
  return new Map(
    route.map((entry: { id: string; seconds: unknown }) => [entry.id, entry.seconds] as const),
  );
};

await test('renderRouteSteps fails on a missing manifest and tolerates a manifest without duration', async (t) => {
  showFilms(t);
  await assert.rejects(renderRouteSteps(names, await filmRoot(t, {})), { code: 'ENOENT' });
  const noDuration = await filmRoot(t, {
    ...manifests,
    'video/block-r1/video-manifest.json': { duration: 'long' },
  });
  const seconds = await routeSeconds(names, noDuration);
  assert.equal(seconds.get('1'), null);
  assert.equal(seconds.get('0'), 187);
});

await test('guide 0a takes the film length from the last chapter end when its manifest has no duration', async (t) => {
  const only0a: CourseNames = {
    ...names,
    route: [{ id: '0a', code: 'П0', group: 'prep', number: '' }],
    branches: [],
    extras: [],
    guides: { '0a': guide('0a', 'g0a.html') },
  };
  const base = 'docs/pages/sdlc-development/guides/assets/video';
  const lengthOf = async (manifest: unknown, chapters: unknown): Promise<unknown> => {
    const root = await filmRoot(t, {
      [`${base}/video-manifest.json`]: manifest,
      [`${base}/block-0a.chapters.json`]: chapters,
    });
    return (await routeSeconds(only0a, root)).get('0a');
  };
  assert.equal(await lengthOf({}, [{ end: 10 }, { end: 125 }]), 125);
  assert.equal(await lengthOf({}, []), null);
  // A withdrawn film has no route minutes, even with a duration and chapters.
  assert.equal(
    await lengthOf({ duration: 301.8, withdrawn: 'не публикуется' }, [{ end: 10 }, { end: 125 }]),
    null,
  );
  await assert.rejects(lengthOf({}, [{ end: 'x' }]), /Film chapter end/u);
  await assert.rejects(lengthOf({}, {}), /chapters must be an array/u);
});

await test('readCourseNames returns the typed names and rejects a malformed file', async (t) => {
  const path = 'docs/pages/sdlc-development/course-names.json';
  const good = await filmRoot(t, { [path]: names });
  assert.deepEqual(await readCourseNames(good), names);
  const brokenRoute = await filmRoot(t, {
    [path]: { ...names, route: [{ id: '0', group: 'prep' }] },
  });
  await assert.rejects(readCourseNames(brokenRoute), assert.AssertionError);
  const brokenGuide = await filmRoot(t, {
    [path]: { ...names, guides: { '0': { title: 'only' } } },
  });
  await assert.rejects(readCourseNames(brokenGuide), assert.AssertionError);
  for (const field of ['courseTitle', 'route', 'branches', 'extras', 'groups', 'guides']) {
    const missing = await filmRoot(t, {
      [path]: Object.fromEntries(Object.entries(names).filter(([key]) => key !== field)),
    });
    await assert.rejects(readCourseNames(missing), assert.AssertionError, field);
  }
});

await test('a step badge shows its number including branch suffix', () => {
  for (const number of ['', '1', '6а', '7'])
    assert.equal(badge(number), `<span class="course-map__no">${number}</span>`);
});

await test('titles break after a nonbreaking hyphen, never inside the word', () => {
  const source = structuredClone(names);
  source.guides['0']!.title = 'Мета\u2011репозиторий продукта';
  const map = renderCourseMap(source, 'preparation');
  assert.match(map, /<h3><a[^>]+>Мета\u2011<wbr>репозиторий продукта<\/a>/u);
  assert.doesNotMatch(map, /<h3>[^]*?Мета\u2011репозиторий/u);
  assert.equal(source.guides['0']!.title, 'Мета\u2011репозиторий продукта');
});

await test('the published route and the lists of the three pages match the sources, including release gating', async (t) => {
  const { readFile } = await import('node:fs/promises');
  const { COURSE_MAP_PAGES, ROUTE_STEPS } = await import('./course-map.ts');
  const root = join(import.meta.dirname, '../../../..');
  const course = await readCourseNames();
  // The catalogs of the menu and of the route differ only in a no-break space of a stage name.
  const spaced = (text: string): string => text.replaceAll('\u00a0', ' ');
  const published = spaced(await readFile(join(root, ROUTE_STEPS), 'utf8'));
  assert.equal(spaced(await renderRouteSteps(course)), published);
  assert.doesNotMatch(published, /"seconds": \d/u, 'no film is on the pages: no minutes');
  showFilms(t);
  const shown: unknown = JSON.parse(await renderRouteSteps(course));
  const hidden: unknown = JSON.parse(await renderRouteSteps(course, root, false));
  assert.ok(Array.isArray(shown));
  assert.notDeepEqual(hidden, shown);
  assert.deepEqual(
    hidden,
    shown.map((step: { course?: string }) =>
      step.course === 'intent' ? { ...step, seconds: null } : step,
    ),
  );
  for (const part of ['preparation', 'intent', 'analysis'] as const)
    assert.equal(
      await readFile(join(root, COURSE_MAP_PAGES[part].part), 'utf8'),
      renderCourseMap(course, part),
      part,
    );
});
