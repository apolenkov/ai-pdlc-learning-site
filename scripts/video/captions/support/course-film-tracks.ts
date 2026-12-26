import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';

import {
  COURSE_FILM_VOICES,
  readCourseFilms,
  readFilm,
} from '../../course-film/course-film-catalog.ts';
import { BLOCK_MAP, INTENT_OVERVIEW } from '../../player/guide-video/guide-video.ts';
import { LANDING_VIDEO } from '../../player/landing/landing-video.ts';
import { type LocalizedCaptionAsset, verifyVideoAsset } from '../../release/video-manifest.ts';
import { CAPTION_LANGUAGES } from '../delivery/caption-delivery.ts';
import { cuesOf } from './cue-durations.ts';

const VOICE_LANGUAGES = COURSE_FILM_VOICES.flatMap((voice) =>
  CAPTION_LANGUAGES.map((language) => ({ voice, language })),
);
/** Rounding slack when comparing a cue duration against the minimum in seconds. */
const DURATION_EPSILON = 1e-6;

export async function readCourseFilmTrackPins(): Promise<Map<string, LocalizedCaptionAsset>> {
  const root = process.cwd();
  const pins = new Map<string, LocalizedCaptionAsset>();
  // They can be off the pages; their tracks stay in the repository.
  const stored = [
    await readFilm(root, BLOCK_MAP.manifest, BLOCK_MAP),
    await readFilm(root, INTENT_OVERVIEW.manifest, INTENT_OVERVIEW),
    await readFilm(root, LANDING_VIDEO.manifest),
  ];
  for (const film of [...(await readCourseFilms(root)), ...stored])
    for (const { voice, language } of VOICE_LANGUAGES) {
      const pin = film.editions[voice].captions[language];
      pins.set(relative(root, resolve(film.source, pin.file)).replaceAll('\\', '/'), pin);
    }
  return pins;
}

export async function checkCourseFilmTracks(
  pins: ReadonlyMap<string, LocalizedCaptionAsset>,
  tracked: ReadonlySet<string>,
  minimum: number,
): Promise<void> {
  for (const [path, pin] of pins) {
    assert.ok(tracked.has(path), `${path}: catalog track must be in Git`);
    const bytes = await readFile(path);
    verifyVideoAsset(bytes, pin);
    const contents = bytes.toString('utf8');
    assert.match(contents, /^WEBVTT\r?\n/u, path);
    const cues = cuesOf(contents);
    assert.ok(cues.length, `${path}: no timed captions`);
    assert.deepEqual(
      cues.filter(({ duration }) => duration + DURATION_EPSILON < minimum),
      [],
      `${path}: caption duration below ${minimum} s`,
    );
  }
}
