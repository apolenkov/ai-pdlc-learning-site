// Reader progress as a plain JSON file: no personal data, validated field by field before it is merged.
import {
  ANCHOR,
  CHECK_NAME,
  isRecord,
  LESSON_CHECKS,
  LESSON_KEY,
  type Marks,
  mergeProgress,
  mergeReading,
  type Place,
  type Progress,
  type Reading,
  type Times,
  toPlace,
} from './progress.ts';

const PROGRESS_FILE_FORMAT = 'ai-pdlc-learning-progress';
const PROGRESS_FILE_VERSION = 1;
const BYTES_PER_KB = 1024;
const MAX_PROGRESS_FILE_KB = 64;
export const MAX_PROGRESS_FILE_BYTES = MAX_PROGRESS_FILE_KB * BYTES_PER_KB;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_YEAR = 365;
const MAX_READING_YEARS = 10;
const MAX_READING_SECONDS =
  MAX_READING_YEARS * DAYS_PER_YEAR * HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE;
const DATE_LENGTH = 10;

export type ProgressFile = Readonly<{
  format: typeof PROGRESS_FILE_FORMAT;
  version: typeof PROGRESS_FILE_VERSION;
  exportedAt: string;
  marks: Marks;
  place?: Place;
  seconds: Times;
}>;

type ProgressFileFailure =
  'too-large' | 'not-json' | 'wrong-format' | 'wrong-version' | 'wrong-shape' | 'bad-name';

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

const knownChecks = (lesson: string): ReadonlySet<string> =>
  new Set(knownLesson(lesson) ? (LESSON_CHECKS[lesson] ?? []) : []);

const dateOf = (now: Date | number): Date => (now instanceof Date ? now : new Date(now));

export const progressFileName = (now: Date | number = Date.now()): string =>
  `ai-pdlc-progress-${dateOf(now).toISOString().slice(0, DATE_LENGTH)}.json`;

const exportNames = (lesson: string, names: readonly string[]): readonly string[] => {
  const checks = knownChecks(lesson);
  return [...new Set(names.filter((name) => checks.has(name) && CHECK_NAME.test(name)))];
};

const exportMarkEntry = (
  lesson: string,
  names: readonly string[],
): readonly (readonly [string, readonly string[]])[] => {
  if (!knownLesson(lesson)) return [];
  const kept = exportNames(lesson, names);
  return kept.length > 0 ? [[lesson, kept]] : [];
};

const exportMarks = (marks: Marks): Marks =>
  Object.fromEntries(
    Object.entries(marks).flatMap(([lesson, names]) => exportMarkEntry(lesson, names)),
  );

const cappedSeconds = (seconds: number): number | undefined =>
  Number.isFinite(seconds) && seconds >= 0
    ? Math.min(Math.floor(seconds), MAX_READING_SECONDS)
    : undefined;

const exportSeconds = (times: Times): Times => {
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(times)) {
    const capped = cappedSeconds(seconds);
    if (knownLesson(lesson) && capped !== undefined) entries.push([lesson, capped]);
  }
  return Object.fromEntries(entries);
};

const copyPlace = (place: Place | undefined): Place | undefined => {
  if (!place || !knownLesson(place.stage)) return undefined;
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

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isSectionShape = (value: unknown): boolean =>
  isRecord(value) && typeof value.anchor === 'string' && isNonNegativeInteger(value.number);

const validPlaceShape = (value: unknown): boolean => {
  if (!isRecord(value)) return false;
  if (typeof value.stage !== 'string' || !isNonNegativeNumber(value.at)) return false;
  return !Object.hasOwn(value, 'section') || isSectionShape(value.section);
};

const validExportTime = (root: Readonly<Record<string, unknown>>): boolean =>
  typeof root.exportedAt === 'string' && root.exportedAt.trim() !== '';

const validPlaceField = (root: Readonly<Record<string, unknown>>): boolean => {
  if (!Object.hasOwn(root, 'place')) return true;
  if (root.place === null || root.place === undefined) return true;
  return validPlaceShape(root.place);
};

const validFieldShape = (
  root: Readonly<Record<string, unknown>>,
  marks: Readonly<Record<string, unknown>>,
  seconds: Readonly<Record<string, unknown>>,
): boolean =>
  validExportTime(root) &&
  Object.values(marks).every(isNameList) &&
  Object.values(seconds).every(isReadingSeconds) &&
  validPlaceField(root);

const validLessonNames = (marks: Readonly<Record<string, unknown>>): boolean =>
  Object.entries(marks).every(
    ([lesson, names]) =>
      LESSON_KEY.test(lesson) && isNameList(names) && names.every((name) => CHECK_NAME.test(name)),
  );

const validSecondsNames = (seconds: Readonly<Record<string, unknown>>): boolean =>
  Object.keys(seconds).every((lesson) => LESSON_KEY.test(lesson));

const validSectionName = (section: unknown): boolean =>
  isRecord(section) && typeof section.anchor === 'string' && ANCHOR.test(section.anchor);

const validPlaceNames = (place: unknown): boolean => {
  if (!isRecord(place)) return true;
  if (typeof place.stage !== 'string' || !LESSON_KEY.test(place.stage)) return false;
  return !Object.hasOwn(place, 'section') || validSectionName(place.section);
};

const validNames = (
  marks: Readonly<Record<string, unknown>>,
  seconds: Readonly<Record<string, unknown>>,
  place: unknown,
): boolean => validLessonNames(marks) && validSecondsNames(seconds) && validPlaceNames(place);

const readLessonMarks = (
  lesson: string,
  rawNames: readonly string[],
): Readonly<{ kept: readonly string[]; skipped: number }> => {
  if (!knownLesson(lesson)) return { kept: [], skipped: rawNames.length };
  const checks = knownChecks(lesson);
  const kept = [...new Set(rawNames.filter((name) => checks.has(name)))];
  const skipped = rawNames.filter((name) => !checks.has(name)).length;
  return { kept, skipped };
};

const readMarks = (
  value: Readonly<Record<string, unknown>>,
): Readonly<{ marks: Marks; skipped: number }> => {
  let skipped = 0;
  const entries: [string, readonly string[]][] = [];
  for (const [lesson, rawNames] of Object.entries(value)) {
    const names = isNameList(rawNames) ? rawNames : [];
    const read = readLessonMarks(lesson, names);
    skipped += read.skipped;
    if (read.kept.length > 0) entries.push([lesson, read.kept]);
  }
  return { marks: Object.fromEntries(entries), skipped };
};

const readSeconds = (
  value: Readonly<Record<string, unknown>>,
): Readonly<{ seconds: Times; skipped: number }> => {
  let skipped = 0;
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(value)) {
    if (knownLesson(lesson) && isReadingSeconds(seconds)) entries.push([lesson, seconds]);
    else skipped += 1;
  }
  return { seconds: Object.fromEntries(entries), skipped };
};

const readPlace = (value: unknown): Readonly<{ place?: Place; skipped: number }> => {
  const place = toPlace(value);
  if (!place) return { skipped: 0 };
  if (!knownLesson(place.stage)) return { skipped: 1 };
  return { place, skipped: 0 };
};

export const readProgressFile = (raw: string): ProgressFileRead => {
  const root = parseRoot(raw);
  if (!root.ok) return root;
  const { marks, seconds, place } = root.value;
  if (!isRecord(marks) || !isRecord(seconds)) return fail('wrong-shape');
  if (!validFieldShape(root.value, marks, seconds)) return fail('wrong-shape');
  if (!validNames(marks, seconds, place)) return fail('bad-name');
  const readM = readMarks(marks);
  const readS = readSeconds(seconds);
  const readP = readPlace(place);
  return {
    ok: true,
    value: {
      marks: readM.marks,
      ...(readP.place ? { place: readP.place } : {}),
      seconds: readS.seconds,
      skippedNames: readM.skipped + readS.skipped + readP.skipped,
    },
  };
};

const incomingProgress = (read: ProgressFileContents): Progress => ({
  version: 1,
  marks: read.marks,
  ...(read.place ? { place: read.place } : {}),
});

export const importProgressFile = (
  raw: string,
  progress: Progress,
  reading: Reading,
): ProgressFileImportResult => {
  const read = readProgressFile(raw);
  if (!read.ok) return read;
  return {
    ok: true,
    value: {
      progress: mergeProgress(progress, incomingProgress(read.value)),
      reading: mergeReading(reading, { version: 1, seconds: read.value.seconds }),
      skippedNames: read.value.skippedNames,
    },
  };
};
