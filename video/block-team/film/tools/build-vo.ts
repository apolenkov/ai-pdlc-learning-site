#!/usr/bin/env node
// Partial advancement of the accepted VO: node tools/build-vo.ts <id,id,…> (pilot: 5).
// Unselected active MP3/JSON/JS and scenes records are preserved; CH5 — a new title.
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
  parse(input: string): unknown;
  stringify: typeof globalThis.JSON.stringify;
};
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseBlocks, selectIds } from './voice.ts';

interface Options {
  root?: string;
  selectedIds: string | string[] | undefined;
  storyboardPath?: string;
  probe?: (path: string) => number;
  minDurations?: Record<string, number>;
  holdReason?: string | undefined;
}
interface Update {
  id: string;
  audioBytes: Buffer;
  alignmentBytes: Buffer;
  duration: number;
  formulaDuration: number;
  readingHold?: { minimum: number; reason: string };
  audioDuration: number;
  alignmentJs: string;
}
interface Plan {
  root: string;
  scenesPath: string;
  scenes: Scene[];
  updates: Update[];
}
const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TITLE = 2;
export const TAIL: Record<string, number> = { '0m': 1.5, 0: 1.5, '0b': 1.5, 2: 1.6, 6: 3 };
export const TAIL_PART = 2;
export const CH = {
  1: 'Зачем нам такая картина',
  2: 'День команды по ролям',
  3: 'Один репозиторий или несколько',
  4: 'Как настроить GitLab',
  5: 'Три этапа, четыре запроса',
  6: 'Что дальше',
};
export const BLOCK_IDS = ['0m', '0', '0b', '1', '2', '3', '4', '5', '6'];

export const probeDuration = (path: string): number =>
  Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
      { encoding: 'utf8' },
    ).trim(),
  );

const asUnknownArray = (value: unknown): unknown[] => {
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    return items;
  }
  return [];
};
const charactersField = (alignment: unknown): unknown[] =>
  alignment !== null && typeof alignment === 'object' && 'characters' in alignment
    ? asUnknownArray(alignment.characters)
    : [];
const startTimesField = (alignment: unknown): unknown[] =>
  alignment !== null &&
  typeof alignment === 'object' &&
  'character_start_times_seconds' in alignment
    ? asUnknownArray(alignment.character_start_times_seconds)
    : [];
const endTimesField = (alignment: unknown): unknown[] =>
  alignment !== null && typeof alignment === 'object' && 'character_end_times_seconds' in alignment
    ? asUnknownArray(alignment.character_end_times_seconds)
    : [];
const secondPair = (start: unknown, end: unknown): { start: number; end: number } | null =>
  typeof start === 'number' &&
  Number.isFinite(start) &&
  start >= 0 &&
  typeof end === 'number' &&
  Number.isFinite(end) &&
  end >= start
    ? { start, end }
    : null;
const alignmentEndTimes = (starts: unknown[], ends: unknown[], id: string): number =>
  starts.reduce<{ end: number; prev: { start: number; end: number } | null }>(
    (acc, start, i) => {
      const pair = secondPair(start, ends[i]);
      if (
        pair === null ||
        (acc.prev !== null && (pair.start < acc.prev.start || pair.end < acc.prev.end))
      )
        throw new Error(`Блок ${id}: некорректные времена alignment`);
      return { end: Math.max(acc.end, pair.end), prev: pair };
    },
    { end: 0, prev: null },
  ).end;
export const validateAlignment = (alignment: unknown, text: string, id: string): number => {
  const characters = charactersField(alignment);
  const starts = startTimesField(alignment);
  const ends = endTimesField(alignment);
  if (
    !characters.length ||
    characters.length !== starts.length ||
    characters.length !== ends.length
  )
    throw new Error(`Блок ${id}: некорректные массивы alignment`);
  if (
    characters.some((char) => typeof char !== 'string' || !char.length) ||
    characters.join('') !== text
  )
    throw new Error(`Блок ${id}: текст alignment не равен storyboard`);
  const alignmentEnd = alignmentEndTimes(starts, ends, id);
  if (alignmentEnd <= 0) throw new Error(`Блок ${id}: пустая длительность alignment`);
  return alignmentEnd;
};

export const sceneDuration = (audioDuration: number, alignmentEnd: number, id: string): number => {
  if (![audioDuration, alignmentEnd].every((value) => Number.isFinite(value) && value > 0))
    throw new Error(`Блок ${id}: длительность должна быть конечной и положительной`);
  const duration =
    Math.ceil((Math.max(audioDuration, alignmentEnd) + (TAIL[id] ?? TAIL_PART)) * 10) / 10;
  if (!Number.isFinite(duration)) throw new Error(`Блок ${id}: переполнение длительности`);
  return duration;
};

/** An extra reading window cannot shorten the mandatory tail. */
const holdSeconds = (id: string, value: unknown): void => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    throw new Error(`Блок ${id}: минимум чтения должен быть конечным положительным числом`);
};
const reasonGiven = (holdReason: string | undefined): boolean =>
  typeof holdReason === 'string' && holdReason.trim() !== '';
const eachHold = (entries: [string, unknown][], ids: string[]): void => {
  for (const [id, value] of entries) {
    selectIds([id], ids);
    holdSeconds(id, value);
  }
};
export const validateReadingHolds: (
  minDurations: Record<string, unknown> | null,
  ids: string[],
  holdReason?: string,
) => void = (minDurations, ids, holdReason) => {
  if (!minDurations || Array.isArray(minDurations))
    throw new Error('minDurations: ожидается объект ID → секунды');
  const entries = Object.entries(minDurations);
  if (entries.length && !reasonGiven(holdReason))
    throw new Error('Окну чтения нужна явная причина (--hold-reason)');
  eachHold(entries, ids);
  if (!entries.length && holdReason !== undefined)
    throw new Error('Причина окна чтения задана без --min-duration');
};

export const readingDuration: (
  formulaDuration: number,
  minimum: number | undefined,
  id: string,
) => number = (formulaDuration, minimum, id) => {
  if (minimum === undefined) return formulaDuration;
  if (!Number.isFinite(minimum) || minimum < formulaDuration)
    throw new Error(`Блок ${id}: минимум чтения меньше длительности по формуле ${formulaDuration}`);
  const duration = Math.ceil(minimum * 10) / 10;
  if (!Number.isFinite(duration)) throw new Error(`Блок ${id}: переполнение окна чтения`);
  return duration;
};

const isScene = (scene: unknown): scene is Scene =>
  Boolean(scene) && typeof scene === 'object' && !Array.isArray(scene);
const asScenes = (value: unknown): Scene[] => {
  if (!Array.isArray(value)) throw new Error('scenes.json: ожидается массив записей');
  const items: unknown[] = value;
  if (!items.every(isScene)) throw new Error('scenes.json: ожидается массив записей');
  return items.filter(isScene);
};
/** validateReadingHolds has run before: the branch below can only be reached with a reason set. */
const requiredReason = (holdReason: string | undefined): string => {
  if (!holdReason?.trim()) throw new Error('Окну чтения нужна явная причина (--hold-reason)');
  return holdReason.trim();
};
interface UpdateInput {
  root: string;
  id: string;
  text: string | undefined;
  scenes: Scene[];
  minDurations: Record<string, number>;
  holdReason: string | undefined;
  probe: (path: string) => number;
}
const matchScene = (scenes: Scene[], id: string): Scene => {
  const matches = scenes.filter(
    (scene) => !scene.overlay && scene.n !== undefined && String(scene.n) === id,
  );
  const [match] = matches;
  if (matches.length !== 1 || !match)
    throw new Error(`Блок ${id}: нужна ровно одна выбранная сцена`);
  if (match.audio !== `assets/vo/scene-${id}.mp3`)
    throw new Error(`Блок ${id}: неожиданный путь активного аудио`);
  return match;
};
interface UpdateSource {
  source: string;
  alignment: unknown;
  alignmentBytes: Buffer;
  audioBytes: Buffer;
  alignmentEnd: number;
}
const readSource = (root: string, id: string, text: string): UpdateSource => {
  const source = resolve(root, 'assets/vo', `block-${id}`);
  const alignmentBytes = readFileSync(`${source}.alignment.json`);
  const alignment = JSON.parse(alignmentBytes.toString('utf8'));
  const alignmentEnd = validateAlignment(alignment, text, id);
  const audioBytes = readFileSync(`${source}.mp3`);
  if (!audioBytes.length) throw new Error(`Блок ${id}: пустой MP3`);
  return { source, alignment, alignmentBytes, audioBytes, alignmentEnd };
};
const holdField = (
  minimum: number | undefined,
  holdReason: string | undefined,
): { readingHold?: { minimum: number; reason: string } } =>
  minimum === undefined ? {} : { readingHold: { minimum, reason: requiredReason(holdReason) } };
const sceneUpdate = ({
  root,
  id,
  text,
  scenes,
  minDurations,
  holdReason,
  probe,
}: UpdateInput): Update => {
  if (text === undefined) throw new Error(`Блок ${id}: нет выбранного текста storyboard`);
  matchScene(scenes, id);
  const { source, alignment, alignmentBytes, audioBytes, alignmentEnd } = readSource(
    root,
    id,
    text,
  );
  const audioDuration = probe(`${source}.mp3`);
  const formulaDuration = sceneDuration(audioDuration, alignmentEnd, id);
  const minimum = minDurations[id];
  return {
    id,
    audioBytes,
    alignmentBytes,
    duration: readingDuration(formulaDuration, minimum, id),
    formulaDuration,
    ...holdField(minimum, holdReason),
    audioDuration: Number(audioDuration.toFixed(2)),
    alignmentJs: `window.ALIGN = window.ALIGN || {};\nwindow.ALIGN[${JSON.stringify(id.padStart(2, '0'))}] = ${JSON.stringify(alignment)};\n`,
  };
};

/** Reads and validates the WHOLE selected set without writing anything. */
export const planBuildVo = ({
  root = defaultRoot,
  selectedIds,
  storyboardPath = resolve(root, '../storyboard.md'),
  probe = probeDuration,
  minDurations = {},
  holdReason,
}: Options): Plan => {
  const ids = selectIds(selectedIds, BLOCK_IDS);
  validateReadingHolds(minDurations, ids, holdReason);
  const blocks = parseBlocks(readFileSync(storyboardPath, 'utf8'));
  const scenesPath = resolve(root, 'scenes.json');
  const scenes = asScenes(JSON.parse(readFileSync(scenesPath, 'utf8')));
  const updates = ids.map((id) =>
    sceneUpdate({ root, id, text: blocks[id], scenes, minDurations, holdReason, probe }),
  );
  const byId = new Map(updates.map((update) => [update.id, update]));
  const nextScenes = scenes.map((scene) => {
    const update = !scene.overlay && scene.n !== undefined ? byId.get(String(scene.n)) : undefined;
    let next = update
      ? { ...scene, duration: update.duration, audioDuration: update.audioDuration }
      : scene;
    if ((!scene.overlay && String(scene.n) === '5') || scene.id === 't5')
      next = { ...next, chapter: CH[5], title: CH[5] };
    return next;
  });
  return { root: resolve(root), scenesPath, scenes: nextScenes, updates };
};

/** Import without side effects. No reading/recopying of unselected VO. */
export const buildVo = (options: Options): Plan => {
  const plan = planBuildVo(options);
  const active = resolve(plan.root, 'assets/vo');
  mkdirSync(active, { recursive: true });
  for (const update of plan.updates) {
    writeFileSync(resolve(active, `scene-${update.id}.mp3`), update.audioBytes);
    writeFileSync(resolve(active, `scene-${update.id}.alignment.json`), update.alignmentBytes);
    writeFileSync(
      resolve(active, `scene-${update.id.padStart(2, '0')}.alignment.js`),
      update.alignmentJs,
    );
  }
  writeFileSync(plan.scenesPath, JSON.stringify(plan.scenes, null, 2) + '\n');
  return plan;
};

const USAGE =
  'Использование: node tools/build-vo.ts [--root <film>] [--min-duration 5=37 --hold-reason <причина>] <id,id,…>';
interface ArgsState {
  root: string;
  selectedIds: string | undefined;
  hasRoot: boolean;
  minDurations: Record<string, number>;
  holdReason: string | undefined;
  skip: boolean;
}
const withMinDuration = (
  spec: string | undefined,
  minDurations: Record<string, number>,
): Record<string, number> => {
  const match = /^(0[bmбм]|0|[1-9]\d*)=(\d+(?:\.\d+)?)$/u.exec(spec ?? '');
  if (!match) throw new Error(USAGE);
  const [id] = selectIds([match[1]], BLOCK_IDS);
  if (id === undefined) throw new Error(USAGE);
  if (Object.hasOwn(minDurations, id)) throw new Error(`Повторное окно чтения: ${id}`);
  return { ...minDurations, [id]: Number(match[2]) };
};
const rootStep = (state: ArgsState, next: string | undefined): ArgsState => {
  if (state.hasRoot || !next || next.startsWith('--')) throw new Error(USAGE);
  return { ...state, root: resolve(next), hasRoot: true, skip: true };
};
const reasonStep = (state: ArgsState, next: string | undefined): ArgsState => {
  if (state.holdReason !== undefined || !next?.trim() || next.startsWith('--'))
    throw new Error(USAGE);
  return { ...state, holdReason: next, skip: true };
};
const argStep = (state: ArgsState, arg: string, next: string | undefined): ArgsState => {
  if (arg === '--root') return rootStep(state, next);
  if (arg === '--min-duration')
    return { ...state, minDurations: withMinDuration(next, state.minDurations), skip: true };
  if (arg === '--hold-reason') return reasonStep(state, next);
  if (state.selectedIds !== undefined || arg.startsWith('--')) throw new Error(USAGE);
  return { ...state, selectedIds: arg };
};

export const parseArgs = (
  args: string[],
): {
  root: string;
  selectedIds: string | undefined;
  minDurations?: Record<string, number>;
  holdReason?: string | undefined;
} => {
  const parsed = args.reduce<ArgsState>(
    (state, arg, i) => (state.skip ? { ...state, skip: false } : argStep(state, arg, args[i + 1])),
    {
      root: defaultRoot,
      selectedIds: undefined,
      hasRoot: false,
      minDurations: {},
      holdReason: undefined,
      skip: false,
    },
  );
  const ids = selectIds(parsed.selectedIds, BLOCK_IDS);
  validateReadingHolds(parsed.minDurations, ids, parsed.holdReason);
  return {
    root: parsed.root,
    selectedIds: parsed.selectedIds,
    ...(Object.keys(parsed.minDurations).length
      ? { minDurations: parsed.minDurations, holdReason: parsed.holdReason }
      : {}),
  };
};

export const main = (args = process.argv.slice(2)): Plan => {
  const plan = buildVo(parseArgs(args));
  for (const update of plan.updates)
    if (update.readingHold)
      console.log(
        `окно чтения блока ${update.id}: ${update.formulaDuration} → ${update.duration} с; ${update.readingHold.reason}`,
      );
  console.log(
    `scenes.json: выбраны ${plan.updates.map((update) => update.id).join(',')}, ${plan.scenes.length} записей, ${plan.scenes
      .filter((scene) => !scene.overlay)
      .reduce((sum, scene) => sum + scene.duration, 0)
      .toFixed(1)} с`,
  );
  return plan;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
