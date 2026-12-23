// Reader progress as a plain JSON file: no personal data, validated field by field before it is merged.
import {
  LESSON_CHECKS,
  isRecord,
  mergeProgress,
  mergeReading,
  type Marks,
  type Place,
  type Progress,
  type Reading,
  type Times,
} from './progress.ts';

const PROGRESS_FILE_FORMAT = 'ai-pdlc-learning-progress';
const PROGRESS_FILE_VERSION = 1;
export const MAX_PROGRESS_FILE_BYTES = 64 * 1024;
const MAX_READING_SECONDS = 10 * 365 * 24 * 60 * 60;

const CHECK_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const LESSON_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const ANCHOR = /^[a-z0-9-]+$/u;

export type ProgressFile = Readonly<{
  format: typeof PROGRESS_FILE_FORMAT;
  version: typeof PROGRESS_FILE_VERSION;
  exportedAt: string;
  marks: Marks;
  place?: Place;
  seconds: Times;
}>;

type ProgressFileFailure =
  | 'too-large'
  | 'not-json'
  | 'wrong-format'
  | 'wrong-version'
  | 'wrong-shape'
  | 'bad-name'
  | 'unknown-lesson';

type ProgressFileContents = Readonly<{
  marks: Marks;
  place?: Place;
  seconds: Times;
  skippedNames: number;
}>;

export type ProgressFileRead =
  | Readonly<{ ok: true; value: ProgressFileContents }>
  | Readonly<{ ok: false; reason: ProgressFileFailure }>;

type ProgressFileImport = Readonly<{
  progress: Progress;
  reading: Reading;
  skippedNames: number;
}>;

export type ProgressFileImportResult =
  | Readonly<{ ok: true; value: ProgressFileImport }>
  | Readonly<{ ok: false; reason: ProgressFileFailure }>;

type ParsedRoot =
  | Readonly<{ ok: true; value: Readonly<Record<string, unknown>> }>
  | Readonly<{ ok: false; reason: ProgressFileFailure }>;

const fail = (
  reason: ProgressFileFailure,
): Readonly<{ ok: false; reason: ProgressFileFailure }> => ({
  ok: false,
  reason,
});

const knownLesson = (lesson: string): boolean =>
  LESSON_KEY.test(lesson) && Object.hasOwn(LESSON_CHECKS, lesson);

const knownChecks = (lesson: string): ReadonlySet<string> => new Set(LESSON_CHECKS[lesson] ?? []);

const dateOf = (now: Date | number): Date => (now instanceof Date ? now : new Date(now));

export const progressFileName = (now: Date | number = Date.now()): string =>
  `ai-pdlc-progress-${dateOf(now).toISOString().slice(0, 10)}.json`;

const exportMarks = (marks: Marks): Marks => {
  const entries: [string, readonly string[]][] = [];
  for (const [lesson, names] of Object.entries(marks)) {
    if (!knownLesson(lesson)) continue;
    const checks = knownChecks(lesson);
    const kept = [...new Set(names.filter((name) => checks.has(name) && CHECK_NAME.test(name)))];
    if (kept.length > 0) entries.push([lesson, kept]);
  }
  return Object.fromEntries(entries);
};

const exportSeconds = (times: Times): Times => {
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(times)) {
    if (!knownLesson(lesson) || !Number.isFinite(seconds) || seconds < 0) continue;
    entries.push([lesson, Math.min(Math.floor(seconds), MAX_READING_SECONDS)]);
  }
  return Object.fromEntries(entries);
};

const copyPlace = (place: Place | undefined): Place | undefined => {
  if (!place) return undefined;
  return place.section
    ? { stage: place.stage, at: place.at, section: { ...place.section } }
    : { stage: place.stage, at: place.at };
};

export const buildProgressFile = (
  progress: Progress,
  reading: Reading,
  now: Date | number = Date.now(),
): ProgressFile => {
  const place = copyPlace(progress.place);
  return {
    format: PROGRESS_FILE_FORMAT,
    version: PROGRESS_FILE_VERSION,
    exportedAt: dateOf(now).toISOString(),
    marks: exportMarks(progress.marks),
    ...(place ? { place } : {}),
    seconds: exportSeconds(reading.seconds),
  };
};

export const serializeProgressFile = (
  progress: Progress,
  reading: Reading,
  now: Date | number = Date.now(),
): string => JSON.stringify(buildProgressFile(progress, reading, now));

const parseRoot = (raw: string): ParsedRoot => {
  if (new TextEncoder().encode(raw).byteLength > MAX_PROGRESS_FILE_BYTES) return fail('too-large');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail('not-json');
  }
  if (!isRecord(parsed) || parsed.format !== PROGRESS_FILE_FORMAT) return fail('wrong-format');
  if (parsed.version !== PROGRESS_FILE_VERSION) return fail('wrong-version');
  return { ok: true, value: parsed };
};

const isNameList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');

const isReadingSeconds = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= MAX_READING_SECONDS;

const validPlaceShape = (value: unknown): boolean => {
  if (!isRecord(value)) return false;
  if (typeof value.stage !== 'string') return false;
  if (typeof value.at !== 'number' || !Number.isFinite(value.at) || value.at < 0) return false;
  if (!Object.hasOwn(value, 'section')) return true;
  const section = value.section;
  return (
    isRecord(section) &&
    typeof section.anchor === 'string' &&
    typeof section.number === 'number' &&
    Number.isInteger(section.number) &&
    section.number >= 0
  );
};

const validFieldShape = (
  root: Readonly<Record<string, unknown>>,
  marks: Readonly<Record<string, unknown>>,
  seconds: Readonly<Record<string, unknown>>,
): boolean => {
  if (typeof root.exportedAt !== 'string' || root.exportedAt.trim() === '') return false;
  if (!Object.values(marks).every(isNameList)) return false;
  if (!Object.values(seconds).every(isReadingSeconds)) return false;
  if (Object.hasOwn(root, 'place') && root.place !== null && root.place !== undefined)
    return validPlaceShape(root.place);
  return true;
};

const validNames = (
  marks: Readonly<Record<string, unknown>>,
  seconds: Readonly<Record<string, unknown>>,
  place: unknown,
): boolean => {
  for (const [lesson, names] of Object.entries(marks)) {
    if (!LESSON_KEY.test(lesson) || !isNameList(names)) return false;
    if (!names.every((name) => CHECK_NAME.test(name))) return false;
  }
  if (Object.keys(seconds).some((lesson) => !LESSON_KEY.test(lesson))) return false;
  if (!isRecord(place)) return true;
  if (typeof place.stage !== 'string' || !LESSON_KEY.test(place.stage)) return false;
  if (!Object.hasOwn(place, 'section')) return true;
  const section = place.section;
  return isRecord(section) && typeof section.anchor === 'string' && ANCHOR.test(section.anchor);
};

const knownLessons = (
  marks: Readonly<Record<string, unknown>>,
  seconds: Readonly<Record<string, unknown>>,
  place: unknown,
): boolean => {
  for (const lesson of [...Object.keys(marks), ...Object.keys(seconds)])
    if (!knownLesson(lesson)) return false;
  return !isRecord(place) || (typeof place.stage === 'string' && knownLesson(place.stage));
};

const readPlace = (place: unknown): Place | undefined => {
  if (!isRecord(place) || typeof place.stage !== 'string' || typeof place.at !== 'number')
    return undefined;
  const section = place.section;
  if (isRecord(section) && typeof section.anchor === 'string' && typeof section.number === 'number')
    return {
      stage: place.stage,
      at: place.at,
      section: { anchor: section.anchor, number: section.number },
    };
  return { stage: place.stage, at: place.at };
};

const readMarks = (
  value: Readonly<Record<string, unknown>>,
): Readonly<{ marks: Marks; skippedNames: number }> => {
  const entries: [string, readonly string[]][] = [];
  let skippedNames = 0;
  for (const [lesson, rawNames] of Object.entries(value)) {
    if (!isNameList(rawNames)) continue;
    const checks = knownChecks(lesson);
    const kept: string[] = [];
    for (const name of rawNames) {
      if (checks.has(name)) {
        if (!kept.includes(name)) kept.push(name);
      } else skippedNames += 1;
    }
    if (kept.length > 0) entries.push([lesson, kept]);
  }
  return { marks: Object.fromEntries(entries), skippedNames };
};

const readSeconds = (value: Readonly<Record<string, unknown>>): Times => {
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(value))
    if (isReadingSeconds(seconds)) entries.push([lesson, seconds]);
  return Object.fromEntries(entries);
};

export const readProgressFile = (raw: string): ProgressFileRead => {
  const root = parseRoot(raw);
  if (!root.ok) return root;
  const { marks, seconds, place } = root.value;
  if (!isRecord(marks) || !isRecord(seconds)) return fail('wrong-shape');
  if (!validFieldShape(root.value, marks, seconds)) return fail('wrong-shape');
  if (!validNames(marks, seconds, place)) return fail('bad-name');
  if (!knownLessons(marks, seconds, place)) return fail('unknown-lesson');
  const read = readMarks(marks);
  const placeValue = readPlace(place);
  return {
    ok: true,
    value: {
      marks: read.marks,
      ...(placeValue ? { place: placeValue } : {}),
      seconds: readSeconds(seconds),
      skippedNames: read.skippedNames,
    },
  };
};

export const importProgressFile = (
  raw: string,
  progress: Progress,
  reading: Reading,
): ProgressFileImportResult => {
  const read = readProgressFile(raw);
  if (!read.ok) return read;
  const incoming: Progress = {
    version: 1,
    marks: read.value.marks,
    ...(read.value.place ? { place: read.value.place } : {}),
  };
  return {
    ok: true,
    value: {
      progress: mergeProgress(progress, incoming),
      reading: mergeReading(reading, { version: 1, seconds: read.value.seconds }),
      skippedNames: read.value.skippedNames,
    },
  };
};
