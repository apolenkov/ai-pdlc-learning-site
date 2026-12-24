import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';

import { readCourseFilms, readFilm } from '../../course-film/course-film-catalog.ts';
import { ALL_GUIDE_VIDEOS } from '../guide-video/guide-video.ts';
import {
  addLandingVideo,
  LANDING_VIDEO,
  publishedVideos,
  storedVideos,
} from '../landing/landing-video.ts';
import { FILMS_OFF_PAGES, isOnPages } from './films-off-pages.ts';

const root = resolve(import.meta.dirname, '../../../..');
const manifests = (films: readonly { manifest: string }[]): string[] =>
  films.map(({ manifest }) => manifest);

await test('the site leaves out the listed films and keeps every other one', async () => {
  const stored = manifests(storedVideos());
  assert.deepEqual(
    FILMS_OFF_PAGES.filter((manifest) => !stored.includes(manifest)),
    [],
    'a line of the list names a film of the course',
  );
  assert.deepEqual(
    manifests(publishedVideos()),
    stored.filter((manifest) => !FILMS_OFF_PAGES.includes(manifest)),
  );
  const films = (await readCourseFilms(root)).map(
    ({ name }) => `video/${name}/video-manifest.json`,
  );
  assert.deepEqual(films.sort(), manifests(publishedVideos()).sort());
});

await test('the landing keeps its place for the film while the film is off', async (t) => {
  const page = await readFile(resolve(root, 'docs/pages/sdlc-development/index.html'), 'utf8');
  if (isOnPages(LANDING_VIDEO)) {
    // The film is on the page: replacing the marker needs the downloaded film and a built site.
    // A source checkout checks the place itself: the marker comment the build replaces is there.
    assert.match(page, /<!-- landing-film:[\s\S]*?-->/u);
    return;
  }
  const { PAGES_WITH_VIDEO } = process.env;
  t.after(() => {
    if (PAGES_WITH_VIDEO === undefined) delete process.env.PAGES_WITH_VIDEO;
    else process.env.PAGES_WITH_VIDEO = PAGES_WITH_VIDEO;
  });
  process.env.PAGES_WITH_VIDEO = '1';
  // Nothing is read or written: the output folder does not exist.
  assert.equal(await addLandingVideo(resolve(root, '.cache/no-such-site'), root), false);
  assert.match(page, /<!-- landing-film: /u);
});

await test('the files of a film off the pages stay in the repository', async () => {
  const files = FILMS_OFF_PAGES.map(async (manifest) => {
    const guide = ALL_GUIDE_VIDEOS.find((spec) => spec.manifest === manifest);
    assert.ok(guide ?? manifest === LANDING_VIDEO.manifest, manifest);
    const film = await readFilm(root, manifest, guide);
    const tracks = Object.values(film.editions).flatMap(({ captions }) => Object.values(captions));
    return [
      resolve(root, dirname(manifest), 'course-film.json'),
      ...tracks.map(({ file }) => resolve(film.source, file)),
    ];
  });
  for (const file of (await Promise.all(files)).flat()) await access(file);
});
