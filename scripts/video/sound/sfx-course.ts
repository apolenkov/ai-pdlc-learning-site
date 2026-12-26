#!/usr/bin/env node
// sfx.json for course videos: events are derived from scenes.json, not from People.focus highlights (the course has none).
//   node scripts/video/sound/sfx-course.ts [--check]
// sfx-mix.ts itself adds swipe and tail subdrop; here — exit from the poster (sub) and hover on explicit focus(...) highlights.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  type SceneEntry,
  type SfxEventConfig,
  type SfxFileConfig,
  type SfxKind,
  timelineScenes,
} from '../../../video/_shared/tools/sfx/sfx-plan.ts';
import { readIfExists } from '../../lib/read-if-exists.ts';
import { COURSE_FILM_BLOCKS } from '../course-film/course-film-blocks.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
// hover — only where the composition itself highlights an element: [scene n, voice-over phrase, source]
const FOCUS_SCENE = 3; // both blocks highlight their elements inside compositions/scene-03.html
const HOVER: Record<string, [string | number, string][]> = {
  // compositions/scene-03.html: focus(0…4, t("First:")…t("Fifth:"))
  'block-r2': [
    [FOCUS_SCENE, 'Первый:'],
    [FOCUS_SCENE, 'Второй:'],
    [FOCUS_SCENE, 'Третий:'],
    [FOCUS_SCENE, 'Четвёртый:'],
    [FOCUS_SCENE, 'Пятый:'],
  ],
  // compositions/scene-03.html: focus(bB, t("content")), focus(pr, t("sentence")), focus(pr, t("sentence", 2) − 0.2);
  // The second "sentence" differs by a period — phraseStart looks up the first occurrence of the phrase.
  'block-r3': [
    [FOCUS_SCENE, 'содержание'],
    [FOCUS_SCENE, 'предложение'],
    [FOCUS_SCENE, 'предложение.'],
  ],
};
const POSTER_END = 2.6; // light title card scene-poster: 0…2.6 s, adds no time
const isKind = (value: unknown): value is SfxKind =>
  value === 'swipe' ||
  value === 'hover' ||
  value === 'subdrop' ||
  value === 'pop' ||
  value === 'click' ||
  value === 'keys';

const check = process.argv.includes('--check');
const FILM_COLUMN = 18; // film name column width in the report line

// Optional fields of a stored motion event: kept only when they carry the right type.
const pickPan = (event: object): { pan?: number } => {
  if ('pan' in event && typeof event.pan === 'number') return { pan: event.pan };
  return {};
};

const pickNote = (event: object): { note?: string } => {
  if ('note' in event && typeof event.note === 'string') return { note: event.note };
  return {};
};

const pickPhraseStart = (event: object): { phraseStart?: number } => {
  if ('phraseStart' in event && typeof event.phraseStart === 'number')
    return { phraseStart: event.phraseStart };
  return {};
};

const isKindAndTime = (event: object): event is { kind: SfxKind; t: number } =>
  'kind' in event && isKind(event.kind) && 't' in event && typeof event.t === 'number';

const toEventConfig = (film: string, event: unknown): SfxEventConfig => {
  if (!event || typeof event !== 'object' || !isKindAndTime(event))
    throw new Error(`${film}: invalid motion event`);
  return {
    kind: event.kind,
    t: event.t,
    ...pickPan(event),
    ...pickNote(event),
    ...pickPhraseStart(event),
  };
};

const isEventsList = (previous: unknown): previous is { events: unknown[] } =>
  previous !== null &&
  typeof previous === 'object' &&
  'events' in previous &&
  Array.isArray(previous.events);

// Events of the previous sfx.json, or null when the file carries no event list.
const previousEvents = (film: string, was: string): SfxEventConfig[] | null => {
  const previous: unknown = JSON.parse(was);
  if (!isEventsList(previous)) return null;
  return previous.events.map((event: unknown): SfxEventConfig => toEventConfig(film, event));
};

const readScenes = (film: string, dir: string): SceneEntry[] => {
  const scenes: unknown = JSON.parse(readFileSync(join(dir, 'scenes.json'), 'utf8'));
  assert.ok(Array.isArray(scenes), `${film}: scenes.json — не массив`);
  assert.ok(
    scenes.every(
      (value: unknown): value is SceneEntry =>
        value !== null &&
        typeof value === 'object' &&
        'duration' in value &&
        typeof value.duration === 'number' &&
        (!('n' in value) || typeof value.n === 'number' || typeof value.n === 'string') &&
        (!('overlay' in value) || typeof value.overlay === 'boolean'),
    ),
    `${film}: scenes.json — не список сцен`,
  );
  return scenes;
};

const hasPoster = (dir: string): boolean =>
  existsSync(join(dir, 'compositions/scene-poster.html')) &&
  readFileSync(join(dir, 'index.html'), 'utf8').includes('scene-poster');

interface FilmLog {
  readonly film: string;
  readonly cfg: SfxFileConfig;
  readonly scenes: number;
  readonly poster: boolean;
  readonly same: boolean;
}

const logFilm = ({ film, cfg, scenes, poster, same }: FilmLog): void => {
  const swipes = Math.max(scenes - 1, 0);
  const subs = (cfg.sub?.length ?? 0) + 1; // + tail (end − 2.3 s) from sfx-plan.ts
  const verdict = same ? 'ok  ' : 'diff';
  console.log(
    `${check ? verdict : 'записан'} ${film.padEnd(FILM_COLUMN)} сцен ${scenes}, swipe ${swipes}, subdrop ${subs}, hover ${cfg.hover?.length ?? 0}${poster ? '' : ' (постера нет)'}`,
  );
};

// Hover map of a film and the poster sub-drop, before any stored events are merged back in.
const buildCfg = (film: string, poster: boolean): SfxFileConfig => ({
  sub: poster ? [POSTER_END] : [],
  hover: HOVER[film] ?? [],
});

// Derives sfx.json for one film from its scenes.json; returns true when the file changes.
const processFilm = (film: string): boolean => {
  const dir = join(root, 'video', film, 'film');
  const timed = timelineScenes(readScenes(film, dir));
  const poster = hasPoster(dir);
  const path = join(dir, 'sfx.json');
  const was = readIfExists(path)?.toString('utf8') ?? '';
  const cfg = buildCfg(film, poster);
  const events = was ? previousEvents(film, was) : null;
  if (events) cfg.events = events;
  const text = JSON.stringify(cfg) + '\n';
  const same = Boolean(was) && JSON.stringify(JSON.parse(was)) === JSON.stringify(cfg);
  logFilm({ film, cfg, scenes: timed.length, poster, same });
  if (!same && !check) writeFileSync(path, text);
  return !same;
};

const bad = COURSE_FILM_BLOCKS.map(processFilm).filter((diff) => diff).length;
if (check && bad) {
  console.error(`sfx-course: ${bad} файлов расходятся со scenes.json — запустите без --check`);
  process.exit(1);
}
