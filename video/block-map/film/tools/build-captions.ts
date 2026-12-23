#!/usr/bin/env node
// Builds subtitles and chapters of the course map film from narration.json and the alignments of both voices.
//   node tools/build-captions.ts            -> renders/block-map.vtt and renders/block-map.chapters.json
//   node tools/build-captions.ts --publish  -> video/block-map/*.vtt, chapters and course-film tracks
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  type Language,
  LANGUAGES,
  readAlignment,
  readNarration,
  type Row,
  rowTimes,
  type Voice,
} from './narration.ts';

interface Scene {
  n: number | string;
  duration: number;
  overlay?: boolean;
  tail?: boolean;
  audio?: string | null;
  step?: number | null;
  chapter: string;
  title: string;
  kind?: string;
}
interface SpeechScene extends Scene {
  start: number;
  titleStart: number;
}
interface Cue {
  start: number;
  end: number;
  text: Row;
}
interface ChapterTiming {
  n: number;
  step: number | null;
  start: number;
  titleStart: number;
  speechStart: number;
  end: number;
  titleKey: string;
}

const MAX_LINE = 42;
const HOLD = 0.35;
const GAP = 0.02;
const MIN_CUE = 0.7;

const CHAPTER_TITLES = [
  { ru: 'Вступление', en: 'Introduction', he: 'מבוא' },
  { ru: 'Что показывает карта', en: 'What the map shows', he: 'מה מופיע במפה' },
  { ru: 'С чего начать', en: 'Where to start', he: 'מאיפה מתחילים' },
  { ru: 'Как выбрать маршрут', en: 'Choosing a route', he: 'בחירת מסלול' },
  { ru: 'Как вернуться к карте', en: 'Returning to the map', he: 'איך חוזרים למפה' },
  { ru: 'В своём темпе', en: 'At your own pace', he: 'בקצב שלכם' },
] as const;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publish = process.argv.includes('--publish');
const terms = (JSON.parse as (text: string) => [string, string][])(
  readFileSync(`${root}/terms.json`, 'utf8'),
);
const manifest = (JSON.parse as (text: string) => Scene[])(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const narration = readNarration();

/** Spoken term in Russian gets its page spelling; a short preposition sticks to the next word. */
const backSub = (text: string): string =>
  terms
    .reduce(
      (acc, [from, to]) =>
        acc.replace(new RegExp(`(?<![\\p{L}\\p{N}])${from}(?![\\p{L}\\p{N}])`, 'giu'), to),
      text,
    )
    .replace(/(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|от|по|на|до|за|из)[ \t]+/giu, '$1\u00a0');

function wrap(text: string): string {
  if (text.length <= MAX_LINE) return text;
  const mid = text.length / 2;
  const candidate = (pattern: RegExp, slack = 0) =>
    [...text.matchAll(pattern)]
      .map((match) => match.index)
      .filter((index) => index <= MAX_LINE + slack && text.length - index - 1 <= MAX_LINE + slack)
      .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  const space = candidate(/ /g) ?? candidate(/ /g, 2) ?? candidate(/\u00a0/g);
  if (space == null)
    throw new Error(`A caption row does not fit two lines of ${MAX_LINE}: ${text}`);
  return `${text.slice(0, space)}\n${text.slice(space + 1)}`;
}

/** Branch names as on the pages: the voice says “six A”. */
const branchNames = (text: string): string =>
  text.replace(/\bsix ([AB])\b/giu, (_, letter: string) => `6${letter.toLowerCase()}`);

const PAGE_SPELLING: Readonly<Record<Language, (text: string) => string>> = {
  ru: backSub,
  en: branchNames,
  he: (text) => text,
};

const format = (text: string, language: Language): string => wrap(PAGE_SPELLING[language](text));

const timestamp = (time: number, separator: string): string => {
  const ms = Math.round(time * 1000);
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor(ms / 60000) % 60;
  const seconds = Math.floor(ms / 1000) % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}${separator}${String(ms % 1000).padStart(3, '0')}`;
};

const sceneTimeline = (scenes: Scene[]): { speech: SpeechScene[]; total: number } => {
  const speech: SpeechScene[] = [];
  let pendingTitle: { start: number } | null = null;
  let at = 0;
  for (const scene of scenes) {
    if (scene.kind === 'title') {
      pendingTitle = { start: scene.overlay && scene.tail ? at - scene.duration : at };
      if (!scene.overlay) at += scene.duration;
    } else {
      speech.push({
        ...scene,
        start: at,
        titleStart: pendingTitle ? pendingTitle.start : at,
      });
      at += scene.duration;
      pendingTitle = null;
    }
  }
  return { speech, total: at };
};

const sceneCues = (scene: SpeechScene, voice: Voice): Cue[] => {
  if (!scene.audio) return [];
  const rows = narration[`block-${scene.n}`];
  if (!rows) throw new Error(`narration.json has no block-${scene.n}`);
  const times = rowTimes(rows, voice, readAlignment(voice, `scene-${scene.n}`));
  return rows.map((row, index) => {
    const time = times[index];
    if (!time) throw new Error(`Missing time for block-${scene.n} in ${voice}`);
    return {
      start: scene.start + time.start,
      end: scene.start + time.end + HOLD,
      text: row,
    };
  });
};

const limitCues = (cues: Cue[]): Cue[] =>
  cues.map((cue, index) => {
    const next = cues[index + 1];
    const end = Math.min(cue.end, next ? next.start - GAP : Infinity);
    return { ...cue, end: Math.max(end, cue.start + MIN_CUE) };
  });

const cuesOfVoice = (voice: Voice, scenes: SpeechScene[]): Cue[] =>
  limitCues(scenes.flatMap((scene) => sceneCues(scene, voice)));

const partTiming = (scene: SpeechScene): ChapterTiming | null =>
  scene.step == null
    ? null
    : {
        n: Number(scene.n),
        step: scene.step,
        start: +scene.titleStart.toFixed(2),
        titleStart: +scene.titleStart.toFixed(2),
        speechStart: +scene.start.toFixed(2),
        end: 0,
        titleKey: scene.chapter,
      };

const chapterTimings = (scenes: SpeechScene[], total: number): ChapterTiming[] => {
  const roundedTotal = +total.toFixed(2);
  const parts = scenes.flatMap((scene) => {
    const part = partTiming(scene);
    return part ? [part] : [];
  });
  const bounded = parts.map((part, index) => ({
    ...part,
    end: parts[index + 1]?.start ?? roundedTotal,
  }));
  const intro: ChapterTiming = {
    n: 0,
    step: null,
    start: 0,
    titleStart: 0,
    speechStart: 0,
    end: bounded[0]?.start ?? roundedTotal,
    titleKey: 'Introduction',
  };
  return [intro, ...bounded];
};

const chapterTitle = (titleKey: string, language: Language): string => {
  const row = CHAPTER_TITLES.find((entry) => entry.en === titleKey);
  if (!row) throw new Error(`No chapter title for ${titleKey}`);
  return row[language];
};

const chapterRecords = (timings: ChapterTiming[], language: Language) =>
  timings.map((timing) => ({
    n: timing.n,
    title: chapterTitle(timing.titleKey, language),
    step: timing.step,
    chapter: chapterTitle(timing.titleKey, language),
    start: timing.start,
    titleStart: timing.titleStart,
    speechStart: timing.speechStart,
    end: timing.end,
  }));

const renderVtt = (cues: Cue[], language: Language): string =>
  `WEBVTT\n\n${cues
    .map(
      (cue) =>
        `${timestamp(cue.start, '.')} --> ${timestamp(cue.end, '.')}\n${format(cue.text[language], language)}\n`,
    )
    .join('\n')}`;

const writeChapters = ({
  path,
  timings,
  language,
  pretty,
}: {
  path: string;
  timings: ChapterTiming[];
  language: Language;
  pretty: boolean;
}) => {
  const rows = chapterRecords(timings, language);
  writeFileSync(path, `${JSON.stringify(rows, null, pretty ? 2 : undefined)}\n`);
};

const linkCopy = (path: string, target: string) => {
  const existing = lstatSync(path, { throwIfNoEntry: false });
  if (existing?.isSymbolicLink() && readlinkSync(path) === target) return;
  const temporary = `${path}.${process.pid}.tmp`;
  symlinkSync(target, temporary);
  renameSync(temporary, path);
};

const publishCaptions = (ruCues: Cue[], enCues: Cue[], timings: ChapterTiming[]) => {
  const home = resolve(root, '..');
  const courseFilm = resolve(home, 'course-film');
  mkdirSync(courseFilm, { recursive: true });
  for (const language of LANGUAGES) {
    const suffix = language === 'ru' ? '' : `.${language}`;
    const ruName = `block-map${suffix}.vtt`;
    writeFileSync(resolve(home, ruName), renderVtt(ruCues, language));
    linkCopy(resolve(courseFilm, `ru-audio.${language}.vtt`), `../${ruName}`);
    writeFileSync(resolve(courseFilm, `en-audio.${language}.vtt`), renderVtt(enCues, language));
    writeChapters({
      path: resolve(home, `block-map.chapters${suffix}.json`),
      timings,
      language,
      pretty: true,
    });
  }
  writeChapters({
    path: resolve(courseFilm, 'chapters.en.json'),
    timings,
    language: 'en',
    pretty: false,
  });
  writeChapters({
    path: resolve(courseFilm, 'chapters.he.json'),
    timings,
    language: 'he',
    pretty: false,
  });
};

const { speech, total } = sceneTimeline(manifest);
const ruCues = cuesOfVoice('ru', speech);
const enCues = cuesOfVoice('en', speech);
const timings = chapterTimings(speech, total);

if (publish) {
  publishCaptions(ruCues, enCues, timings);
} else {
  const renders = resolve(root, 'renders');
  mkdirSync(renders, { recursive: true });
  writeFileSync(resolve(renders, 'block-map.vtt'), renderVtt(ruCues, 'ru'));
  writeChapters({
    path: resolve(renders, 'block-map.chapters.json'),
    timings,
    language: 'ru',
    pretty: true,
  });
}
console.log(`scenes ${speech.length}, cues ${ruCues.length}, ${total.toFixed(1)} s`);
