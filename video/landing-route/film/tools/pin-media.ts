#!/usr/bin/env node
// Pins of the film from the finished files: size and sha256 in ../video-manifest.json, ../course-film.json and
// ../MEDIA.sha256 (paths as on disk, `shasum -a 256 -c MEDIA.sha256` passes from video/landing-route).
//   node tools/pin-media.ts tracks   subtitles, chapters and word timings, after make-vtt and make-chapters
//   node tools/pin-media.ts          the same, the voice and the films, after tools/assemble.ts
import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { mediaUrl } from '../../../../scripts/video/release/media-release.ts';

interface Pin {
  file: string;
  sha256: string;
  size: number;
}
interface Release extends Pin {
  url: string;
}
interface Manifest extends Release {
  version: string;
  master: Pin & { version: string; note: string };
  poster: Pin;
  tracks: Record<string, Pin>;
  localized: { en: { video: Release; captions: Pin; chapters: Pin } };
  duration: number;
  note: string;
  captions: number;
  chapters: number;
}
interface CourseFilm {
  editions: Record<'ru' | 'en', { video: Pin; captions: Record<string, Pin> }>;
}

const home = resolve(import.meta.dirname, '../..');
const FINAL = 'film/renders/final';
const NOTE =
  'Ролик публичной главной: главы идут по порядку страницы. Одна английская картинка для двух голосов, кадр опубликованной главной снят film/tools/shoot-page.ts. Голоса — готовые записи, лишние фразы вырезаны по паузам. Веб-версия 1280×720, CRF 30, −16 LUFS.';
const tracksOnly = process.argv[2] === 'tracks';

const text = (path: string): string => readFileSync(resolve(home, path), 'utf8');
const pin = (path: string): Omit<Pin, 'file'> => ({
  sha256: createHash('sha256')
    .update(readFileSync(resolve(home, path)))
    .digest('hex'),
  size: statSync(resolve(home, path)).size,
});
const cues = (path: string): number => text(path).split(' --> ').length - 1;

const manifest = (JSON.parse as (json: string) => Manifest)(text('video-manifest.json'));
const course = (JSON.parse as (json: string) => CourseFilm)(text('course-film.json'));
const english = manifest.localized.en;

for (const track of [...Object.values(manifest.tracks), english.captions, english.chapters])
  Object.assign(track, pin(track.file));
for (const { captions } of Object.values(course.editions))
  for (const track of Object.values(captions))
    Object.assign(track, pin(`course-film/${track.file}`));
manifest.captions = cues('landing-route.vtt');
manifest.chapters = cues('landing-route.chapters.vtt');

if (!tracksOnly) {
  const scenes = (JSON.parse as (json: string) => { duration: number }[])(text('film/scenes.json'));
  manifest.note = NOTE;
  manifest.duration = Number(scenes.reduce((sum, { duration }) => sum + duration, 0).toFixed(3));
  const web = pin(`${FINAL}/landing-route-720p.mp4`);
  const master = pin(`${FINAL}/landing-route-1080p.mp4`);
  const version = web.sha256.slice(0, 12);
  Object.assign(manifest, web, { url: mediaUrl(manifest.file, web.sha256), version });
  Object.assign(manifest.master, master, { version: master.sha256.slice(0, 12) });
  const webEn = pin(`${FINAL}/landing-route-720p.en.mp4`);
  Object.assign(english.video, webEn, { url: mediaUrl(english.video.file, webEn.sha256) });
  Object.assign(course.editions.ru.video, master);
  Object.assign(course.editions.en.video, pin(`${FINAL}/landing-route-1080p.en.mp4`));
}

const sums = text('MEDIA.sha256')
  .trim()
  .split('\n')
  .map((line) => {
    const path = line.slice(66);
    const waits = tracksOnly && (path.startsWith(`./${FINAL}/`) || path.endsWith('.mp3'));
    return waits ? line : `${pin(path).sha256}  ${path}`;
  });
writeFileSync(resolve(home, 'video-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(resolve(home, 'course-film.json'), `${JSON.stringify(course, null, 2)}\n`);
writeFileSync(resolve(home, 'MEDIA.sha256'), `${sums.join('\n')}\n`);
process.stdout.write(
  `pin-media: ${manifest.version}, ${String(manifest.duration)} s, ${String(manifest.captions)} cues, ${String(manifest.chapters)} chapters\n`,
);
