#!/usr/bin/env node
// Lays out the block voiceovers (assets/vo/block-N.*) across scenes and rebuilds scenes.json.
// node tools/build-vo.ts <id,id> # only the selected blocks (currently 3,5); the other active files and scenes.json entries are kept by value
// Blocks: 0, 0b (how the process changes), 1–5 (parts), 6 (finale). Block N → assets/vo/scene-N.mp3, scene-N.alignment.json and scene-NN.alignment.js (scene id NN).
// Scene duration = audio + tail (TAIL); part title cards — an overlay of TITLE seconds on the scene start (overlay).
interface Scene {
  n?: number | string;
  id?: string;
  kind?: string;
  overlay?: boolean;
  tail?: boolean;
  planned?: boolean;
  duration: number;
  audio?: string | null;
  audioDuration?: number;
  chapter?: string;
  title?: string;
  step?: string | number | null;
  of?: string | number;
  header?: { mode: string; total: number };
}
declare const JSON: {
  parse<T = unknown>(input: string, reviver?: (key: string, value: T) => T): T;
  stringify: typeof globalThis.JSON.stringify;
};
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseBlocks } from './voice-p4.ts';

const root: string = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TITLE = 2; // part title card over the first phrase
export const TAIL: Record<string, number> = { '0m': 1.5, 0: 1.5, '0b': 1.5, 3: 2.2, 5: 1.8, 6: 3 }; // tail after speech, s; for parts TAIL_PART
// 3: 2.2 — the last line of part 3 (9 words) is cut by bumper t4 (tail) and must hold ≥ 9/3 + 1 = 4 s.
export const TAIL_PART = 2;

// R2: approved two-tail-card plan (t2/t4 land on the quiet tail of the previous scene).
// The config must exist and match native facts; otherwise STOP before any writes.
const PLAN_FILE = `${root}/tools/vo-tail-plan.json`;
const fail: (msg: string) => never = (msg) => {
  throw new Error(`build-vo: ${msg}; активные файлы не изменены`);
};
const finite = (value: unknown, field: string) => {
  if (typeof value !== 'number' || !Number.isFinite(value))
    fail(`${field}: требуется конечное число (number)`);
  return value;
};
const plan: {
  [field: string]: unknown;
  format: number;
  filmSeconds: number;
  titleDurationSeconds: number;
  clock: {
    [field: string]: number;
    indexDurationRoundingSeconds: number;
    oneDecodedSampleSeconds: number;
  };
  chaptersVoiceStarts: number[];
  tails: {
    [field: string]: unknown;
    of: number;
    titleId: string;
    previousBlock: string;
    previousCue: { [field: string]: number; trimmedEnd: number };
    previousAlignmentSpokenEnd: number;
    previousConservativeEnd: number;
    previousDecodedDuration: number;
    previousHtmlAudioDuration: number;
    previousIndexAudioDataDuration: number;
    previousReadDeadline: number;
    previousSceneStart: number;
    visualEnd: number;
    visualStart: number;
  }[];
} = JSON.parse(readFileSync(PLAN_FILE, 'utf8'));
if (plan.format !== 1) fail('vo-tail-plan.json: неизвестный format');
// Historical literal 221.5 removed; filmSeconds comes from the approved plan and is checked against the map below.
if (TITLE !== plan.titleDurationSeconds) fail('vo-tail-plan.json: titleDurationSeconds != 2');
if (plan.clock.indexDurationRoundingSeconds <= 0 || plan.clock.oneDecodedSampleSeconds <= 0)
  fail('vo-tail-plan.json: clock guard отсутствует');
// Required static facts must never pass comparisons as undefined, NaN or numeric strings.
for (const field of ['filmSeconds', 'titleDurationSeconds', 'cueCount']) finite(plan[field], field);
for (const field of ['indexDurationRoundingSeconds', 'oneDecodedSampleSeconds'])
  finite(plan.clock[field], `clock.${field}`);
if (plan.chaptersVoiceStarts.length !== 2) fail('chaptersVoiceStarts: требуются две границы');
plan.chaptersVoiceStarts.forEach((value, i) => finite(value, `chaptersVoiceStarts[${i}]`));
if (plan.tails.length !== 2) fail('tails: требуются два плана');
for (const [i, tail] of plan.tails.entries()) {
  for (const field of [
    'of',
    'visualStart',
    'visualEnd',
    'previousSceneStart',
    'previousIndexAudioDataDuration',
    'previousHtmlAudioDuration',
    'previousDecodedDuration',
    'previousAlignmentSpokenEnd',
    'previousConservativeEnd',
    'previousReadDeadline',
  ])
    finite(tail[field], `tails[${i}].${field}`);
  for (const field of [
    'originalStart',
    'originalEnd',
    'trimmedEnd',
    'wordCount',
    'neededSeconds',
    'availableSeconds',
  ])
    finite(tail.previousCue[field], `tails[${i}].previousCue.${field}`);
}
const TAIL_OF = plan.tails.map((t) => t.of);
if (
  TAIL_OF.length !== 2 ||
  TAIL_OF.slice()
    .sort((a, b) => a - b)
    .join(',') !== '2,4'
)
  fail('vo-tail-plan.json: tail-титры должны быть ровно of=2 и of=4');
// Selected blocks: an explicit list, no "all". Other active audio, alignment and scenes.json records are untouched.
const SELECTED = (process.argv[2] ?? '').split(',').filter(Boolean);
const BLOCKS = ['0m', '0', '0b', '1', '2', '3', '4', '5', '6'];
if (
  !SELECTED.length ||
  new Set(SELECTED).size !== SELECTED.length ||
  SELECTED.some((id) => !BLOCKS.includes(id) || id === '0m')
)
  fail('нужен явный список блоков, например 3,5 (0m и all не допускаются)');
const HEADER = { mode: 'parts', total: 5 };
const meta: Record<
  string,
  { n: string | number; chapter: string; step: number | null; title: string; kind?: string }
> = {};
const CH: Record<number, string> = {
  1: 'Пять понятий',
  2: 'Как устроен',
  3: 'Store шаг за шагом',
  4: 'Версия кода',
  5: 'Контракт и запросы изменения',
  6: 'Что дальше',
};
for (const n of [1, 2, 3, 4, 5, 6]) {
  const chapter = CH[n] ?? fail(`нет названия главы ${n}`);
  meta[n] = { n, chapter, step: n <= 5 ? n : null, title: chapter };
}
meta[0] = { n: 0, chapter: 'Зачем это нужно', step: null, title: 'Зачем это нужно' };
meta['0b'] = {
  n: '0b',
  chapter: 'Как меняется процесс',
  step: null,
  title: 'Как меняется процесс',
};
meta['0m'] = { ...meta[0], n: '0m', title: 'Карта маршрута' }; // course map before the intro: same chapter as the intro

// Check every block before creating directories or replacing any active media/metadata.
// A partial/interrupted TTS run leaves old blocks in assets/vo; those must keep production pending.
const narration = parseBlocks(readFileSync(`${root}/../storyboard.md`, 'utf8'));
const prepared = ['0m', 0, '0b', ...Array.from({ length: 6 }, (_, i) => i + 1)].map((n) => {
  const align: { characters: string[]; character_end_times_seconds: number[] } = JSON.parse(
    readFileSync(`${root}/assets/vo/block-${n}.alignment.json`, 'utf8'),
  );
  if (
    typeof narration[n] !== 'string' ||
    !narration[n] ||
    !Array.isArray(align.characters) ||
    align.characters.join('') !== narration[n]
  ) {
    throw new Error(
      `build-vo: alignment блока ${n} не совпадает с утверждённым storyboard; активные файлы не изменены`,
    );
  }
  return { n, align };
});

// W3b: block 0m was not re-voiced. The active scene-0m.mp3 is the same recording, level-matched
// (scripts/video/sound/vo-levels.ts), so its bytes differ from block-0m.mp3. The build does not overwrite it
// and stops BEFORE the first directory/file if it is missing. The other blocks (0, 0b, 1–6) were re-voiced and are replaced.
const KEEP_ACTIVE = new Set(['0m']);
for (const n of KEEP_ACTIVE) {
  if (!existsSync(`${root}/assets/vo/scene-${n}.mp3`))
    fail(`нет активного scene-${n}.mp3: блок ${n} не переозвучивается, подмена запрещена`);
}

// R2: durations are captured before any writes (ffprobe only reads assets/vo).
// Selected blocks are measured from the active (level-matched) scene-N.mp3 — that is the real film sound; the rest — as in the approved plan.
const probed = prepared.map(({ n }) =>
  Number(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'csv=p=0',
        SELECTED.includes(String(n))
          ? `${root}/assets/vo/scene-${n}.mp3`
          : `${root}/assets/vo/block-${n}.mp3`,
      ],
      { encoding: 'utf8' },
    ).trim(),
  ),
);
if (probed.some((d) => !Number.isFinite(d) || d <= 0))
  fail('ffprobe: неизвестная длительность озвучки');

// R2: the film plan is built and validated in memory before any writes.
const out: Scene[] = [];
const previousScenes: (Scene & { audioDuration: number })[] = JSON.parse(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const kept = (n: string | number) => {
  const old = previousScenes.find((s) => s.kind !== 'title' && String(s.n) === String(n));
  if (!old || !Number.isFinite(old.duration) || !Number.isFinite(old.audioDuration))
    fail(`scenes.json: нет принятой записи сцены ${n}`);
  return old;
};
const sceneDuration = (
  n: string | number,
  audioDuration: number,
  align: { character_end_times_seconds: number[] },
): number =>
  finite(
    Math.ceil(
      (Math.max(
        audioDuration,
        align.character_end_times_seconds.at(-1) ?? fail(`блок ${n}: пустой alignment`),
      ) +
        (TAIL[n] ?? TAIL_PART)) *
        10,
    ) / 10,
    `block-${n}.duration`,
  );
const titleCard = (n: string | number, m: (typeof meta)[string]): Scene => ({
  id: `t${n}`,
  kind: 'title',
  of: n,
  overlay: true,
  duration: TITLE,
  chapter: m.chapter,
  step: n,
  title: m.title,
  audio: null,
  header: HEADER,
  ...((TAIL_OF as (string | number)[]).includes(n) ? { tail: true } : {}),
});
prepared.forEach(({ n, align }, i) => {
  const chosen = SELECTED.includes(String(n));
  const audioDuration = chosen
    ? (probed[i] ?? fail(`нет замера ffprobe для блока ${n}`))
    : kept(n).audioDuration;
  const m = meta[n] ?? fail(`нет метаданных сцены ${n}`);
  const duration = chosen ? sceneDuration(n, audioDuration, align) : kept(n).duration;
  if (n >= (1 as string | number) && n <= (5 as string | number)) out.push(titleCard(n, m));
  out.push({
    n,
    duration,
    chapter: m.chapter,
    step: m.step,
    title: m.title,
    audio: `assets/vo/scene-${n}.mp3`,
    header: HEADER,
    audioDuration: Number(audioDuration.toFixed(2)),
  });
});

// R2: fail-closed checks of the two tail cards (t2/t4). Any drift = STOP before writes.
const tails = out.filter((s) => s.kind === 'title' && s.tail === true);
if (tails.length !== 2 || tails.map((s) => s.id).join(',') !== 't2,t4')
  fail('в плане должны быть ровно два tail-титра t2,t4');
const startFor = (s: Scene, cursor: number): number =>
  s.kind === 'title' && s.overlay && s.tail ? cursor - s.duration : cursor;
const starts = new Map<string, number>();
const cursor = out.reduce((acc, s) => {
  if (s.kind === 'title') {
    starts.set(s.id ?? fail('scenes.json: титр без id'), startFor(s, acc));
    return acc;
  }
  starts.set(String(s.n), acc);
  return acc + s.duration;
}, 0);
finite(cursor, 'computedFilmSeconds');
if (Math.abs(cursor - plan.filmSeconds) > 1e-9)
  fail(`сумма сцен ${cursor} != ${plan.filmSeconds} с`);
for (const t of plan.tails) {
  const titleStart = starts.get(t.titleId) ?? fail(`${t.titleId}: нет старта титра`);
  finite(titleStart, `${t.titleId}.titleStart`);
  const titleEnd = finite(titleStart + TITLE, `${t.titleId}.titleEnd`);
  const prevStart = finite(starts.get(t.previousBlock), `${t.titleId}.previousSceneStart`);
  const idx = prepared.findIndex((p) => String(p.n) === t.previousBlock);
  const alignEnd = finite(
    prepared[idx]?.align.character_end_times_seconds.at(-1),
    `${t.titleId}.alignmentSpokenEnd`,
  );
  const probedSec = probed[idx] ?? fail(`${t.titleId}: нет замера предыдущего блока`);
  const indexDuration = Number(probedSec.toFixed(2));
  if (Math.abs(prevStart - t.previousSceneStart) > 1e-9)
    fail(`${t.titleId}: начало предыдущей сцены не совпадает с планом`);
  if (Math.abs(probedSec - t.previousHtmlAudioDuration) > plan.clock.indexDurationRoundingSeconds)
    fail(`${t.titleId}: дрейф clock ffprobe != HTML playback-zero`);
  if (
    Math.abs(t.previousHtmlAudioDuration - t.previousDecodedDuration) >
    plan.clock.oneDecodedSampleSeconds
  )
    fail(`${t.titleId}: HTML/decoded clock не сходятся в 1 сэмпл`);
  if (Math.abs(indexDuration - t.previousIndexAudioDataDuration) > 1e-9)
    fail(`${t.titleId}: дрейф data-duration`);
  if (Math.abs(alignEnd - t.previousAlignmentSpokenEnd) > 1e-6)
    fail(`${t.titleId}: дрейф конца озвучки`);
  const conservativeEnd = finite(
    prevStart + Math.max(probedSec, alignEnd, indexDuration),
    `${t.titleId}.conservativeEnd`,
  );
  if (Math.abs(conservativeEnd - t.previousConservativeEnd) > 1e-6)
    fail(`${t.titleId}: консервативная граница ${conservativeEnd} != ${t.previousConservativeEnd}`);
  if (conservativeEnd > titleStart + 1e-9)
    fail(`${t.titleId}: озвучка предыдущей сцены не помещается до ${titleStart}`);
  if (t.previousReadDeadline > titleStart + 1e-9)
    fail(`${t.titleId}: дедлайн чтения ${t.previousReadDeadline} > ${titleStart}`);
  if (t.previousCue.trimmedEnd > titleStart + 1e-9)
    fail(`${t.titleId}: конец последней реплики ${t.previousCue.trimmedEnd} > ${titleStart}`);
  if (Math.abs(titleStart - t.visualStart) > 1e-9 || Math.abs(titleEnd - t.visualEnd) > 1e-9)
    fail(`${t.titleId}: визуальный интервал не совпадает с планом`);
}

mkdirSync(`${root}/assets/vo`, { recursive: true });
prepared
  .filter(({ n }) => SELECTED.includes(String(n)))
  .forEach(({ n, align }) => {
    if (!existsSync(`${root}/assets/vo/scene-${n}.mp3`))
      fail(`нет активного scene-${n}.mp3 (выровненный по громкости)`);
    writeFileSync(`${root}/assets/vo/scene-${n}.alignment.json`, JSON.stringify(align));
    execFileSync(
      'node',
      [
        `${root}/tools/json2js.ts`,
        'align',
        `${root}/assets/vo/scene-${n}.alignment.json`,
        String(n).padStart(2, '0'),
      ],
      { stdio: 'inherit' },
    );
  });
writeFileSync(`${root}/scenes.json`, JSON.stringify(out, null, 2) + '\n');
console.log(
  `scenes.json: ${out.length} записей, ${out
    .filter((s) => !s.overlay)
    .reduce((a, s) => a + s.duration, 0)
    .toFixed(1)} с`,
);
