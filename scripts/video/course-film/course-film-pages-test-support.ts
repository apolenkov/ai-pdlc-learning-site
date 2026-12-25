import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

import { CAPTION_LANGUAGES } from '../captions/delivery/caption-delivery.ts';
import type { Voice } from '../pilot/pilot-video-manifest.ts';
import { GUIDE_VIDEO_DIR, sha256 } from '../release/video-manifest.ts';
import {
  COURSE_FILM_MEDIA,
  COURSE_FILM_VOICES,
  type CourseFilm,
  filmVideo,
  readCourseFilms,
} from './course-film-catalog.ts';
import { addCourseFilmEditions } from './course-film-pages.ts';

const run = promisify(execFile);

/** Two pitches a listener can tell apart, so a switched voice is audible: 440 Hz and 660 Hz. */
const RU_TONE_HZ = 440;
const EN_TONE_HZ = 660;

/** Two seconds of one picture with two different voices, as the published pairs are built. */
export async function makeFilmPair(dir: string): Promise<{ ru: string; en: string }> {
  const picture = ['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=30:duration=2'];
  const codec = ['-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-c:a', 'aac'];
  const pair = { ru: resolve(dir, 'pair.ru.mp4'), en: resolve(dir, 'pair.en.mp4') };
  for (const [file, tone] of [
    [pair.ru, RU_TONE_HZ],
    [pair.en, EN_TONE_HZ],
  ] as const)
    await run('ffmpeg', [
      ...['-v', 'error', '-y', ...picture],
      ...['-f', 'lavfi', '-i', `sine=frequency=${tone}:sample_rate=48000:duration=2`],
      ...[...codec, '-shortest', file],
    ]);
  return pair;
}

/** One voice of a film in the download cache: a film with separate voices is really cut by ffmpeg,
 * so it needs the real media, and every cached copy is pinned to the bytes the manifest will name. */
async function cachedEdition({
  film,
  voice,
  cache,
}: {
  film: CourseFilm;
  voice: Voice;
  cache: string;
}) {
  const asset = film.editions[voice].video;
  const bytes = film.delivery
    ? await readFile(resolve(cache, `pair.${voice}.mp4`))
    : Buffer.from(`synthetic ${asset.file}`);
  await writeFile(resolve(cache, asset.file), bytes);
  return { ...asset, size: bytes.length, sha256: sha256(bytes) };
}

export async function addCourseFilmFixture(
  source: string,
  root: string,
  site: string,
): Promise<string> {
  const films = await readCourseFilms(source);
  const cache = resolve(root, GUIDE_VIDEO_DIR);
  await mkdir(cache, { recursive: true });
  await makeFilmPair(cache);
  for (const film of films) {
    const folder = resolve(root, 'video', film.name);
    await mkdir(folder, { recursive: true });
    await symlink(film.source, resolve(folder, 'course-film'));
    for (const voice of COURSE_FILM_VOICES)
      film.editions[voice].video = await cachedEdition({ film, voice, cache });
    await writeFile(resolve(folder, 'course-film.json'), JSON.stringify(film));
  }
  await addCourseFilmEditions(site, root);
  // The caller breaks this file to check the SHA-256 of a published MP4: the landing pair is always one.
  const landing = films.find((film) => !film.guide);
  assert.ok(landing, 'the catalog has no landing film');
  return resolve(site, COURSE_FILM_MEDIA, filmVideo(landing, 'ru'));
}

/** A landing page in one locale: the player tag with the tracks of that locale. */
export interface LandingFixture {
  base: string;
  video: string;
  captions: string;
  chapters: string;
  lang: 'en' | 'he' | 'ru';
}

export function localizedLandingFixture({
  base,
  video,
  captions,
  chapters,
  lang,
}: LandingFixture): string {
  const tracks = CAPTION_LANGUAGES.map(
    (code) =>
      `<track kind="subtitles" srclang="${code}" src="${base}${captions}"${code === lang ? ' default' : ''}>`,
  ).join('');
  const chapter =
    lang === 'he'
      ? `<track kind="chapters" srclang="he" label="פרקים" src="${base}${chapters}">`
      : `<track kind="chapters" src="${base}${chapters}">`;
  return `<html><body><figure class="hero-media"><video><source src="${base}${video}">${tracks}${chapter}</video></figure></body></html>`;
}

export async function checkRussianDefaultMismatch(
  site: string,
  run: () => { status: number | null; stderr: string },
): Promise<void> {
  const page = resolve(site, 'ru/index.html');
  const original = await readFile(page, 'utf8');
  const changed = original.replace(/(<source src="[^"]+landing-route\.)ru(\.mp4")/u, '$1en$2');
  assert.notEqual(changed, original);
  await writeFile(page, changed);
  const rejected = run();
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /landing-route\.ru\.mp4/u);
  await writeFile(page, original);
}

/** The same pages with the films taken off the site: a player left behind is an error. */
export const checkFilmsTakenOff = (
  run: (env: NodeJS.ProcessEnv) => { status: number | null; stderr: string },
): void => {
  const left = run({ ...process.env, FILMS_ON_PAGES: '' });
  assert.notEqual(left.status, 0);
  assert.match(left.stderr, /shows a film that is off the pages/u);
};
