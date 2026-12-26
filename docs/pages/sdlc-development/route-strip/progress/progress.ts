// Reader progress lives only in this browser: marks by permanent check name and reading time by lesson.
import routeChecks from '../../guides/route-checks.json' with { type: 'json' };

export const PROGRESS_KEY = 'ai-pdlc-learning:progress';
export const READING_KEY = 'ai-pdlc-learning:reading-time';
const PROGRESS_VERSION = 1;
const READING_VERSION = 1;

/** The lesson may be one this page does not know yet: check it before showing a link to it. */
export type Place = Readonly<{
  stage: string;
  section?: Readonly<{ anchor: string; number: number }>;
  at: number;
}>;
export type Marks = Readonly<Record<string, readonly string[]>>;
export type Progress = Readonly<{ version: 1; marks: Marks; place?: Place }>;
export type Times = Readonly<Record<string, number>>;
export type Reading = Readonly<{ version: 1; seconds: Times }>;
export type StoreFailure = 'blocked' | 'full' | 'newer';
export type StoreResult<T> =
  Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; reason: StoreFailure; value: T }>;

export const LESSON_CHECKS: Readonly<Record<string, readonly string[]>> = routeChecks;

export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const unique = (items: readonly string[]): string[] => [...new Set(items)];
export const CHECK_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
export const LESSON_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
export const ANCHOR = /^[a-z0-9-]+$/u;

/** A stored lesson may be unknown to this page yet; only names that are safe keys can be kept. */
const isLessonKey = (lesson: string): boolean =>
  LESSON_KEY.test(lesson) && !Object.hasOwn(Object.prototype, lesson);

const isKnownLesson = (lesson: string): boolean => Object.hasOwn(LESSON_CHECKS, lesson);

/** The marked names of a lesson, or nothing when the stored lesson name is not a safe key. */
const keepNames = (lesson: string, marks: unknown): readonly string[] =>
  isLessonKey(lesson) ? validNames(marks) : [];
export const okResult = <T>(value: T): StoreResult<T> => ({ ok: true, value });
export const failedResult = <T>(reason: StoreFailure, value: T): StoreResult<T> => ({
  ok: false,
  reason,
  value,
});
export const blockedResult = <T>(value: T): StoreResult<T> => failedResult('blocked', value);
export const fullResult = <T>(value: T): StoreResult<T> => failedResult('full', value);
export const newerResult = <T>(value: T): StoreResult<T> => failedResult('newer', value);

export const emptyProgress = (): Progress => ({ version: 1, marks: {} });
export const emptyReading = (): Reading => ({ version: 1, seconds: {} });

const validNames = (value: unknown): readonly string[] => {
  if (!Array.isArray(value)) return [];
  return unique(value.filter(isString).filter((name) => CHECK_NAME.test(name)));
};

const normalizeMarks = (value: Readonly<Record<string, unknown>>): Marks => {
  const entries: [string, readonly string[]][] = [];
  for (const [lesson, marks] of Object.entries(value)) {
    const names = keepNames(lesson, marks);
    if (names.length > 0) entries.push([lesson, names]);
  }
  return Object.fromEntries(entries);
};
const normalizeSeconds = (value: Readonly<Record<string, unknown>>): Times => {
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(value)) {
    const keep =
      isLessonKey(lesson) &&
      typeof seconds === 'number' &&
      Number.isFinite(seconds) &&
      seconds >= 0;
    if (keep) entries.push([lesson, seconds]);
  }
  return Object.fromEntries(entries);
};

export const toPlace = (value: unknown): Place | undefined => {
  if (!isRecord(value)) return undefined;
  const { stage, at, section } = value;
  if (
    typeof stage !== 'string' ||
    !isLessonKey(stage) ||
    typeof at !== 'number' ||
    !Number.isFinite(at) ||
    at < 0
  )
    return undefined;
  if (!Object.hasOwn(value, 'section')) return { stage, at };
  if (
    !isRecord(section) ||
    typeof section.anchor !== 'string' ||
    !ANCHOR.test(section.anchor) ||
    typeof section.number !== 'number' ||
    !Number.isInteger(section.number) ||
    section.number < 0
  )
    return undefined;
  return { stage, at, section: { anchor: section.anchor, number: section.number } };
};

export type Parsed<T> = Readonly<{ kind: 'value'; value: T }> | Readonly<{ kind: 'newer' }>;

export const parseObject = (raw: string | null): Readonly<Record<string, unknown>> | null => {
  if (raw === null || raw === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/** A reader with a newer build wrote the record: this page must not overwrite it. */
const isFromNewerVersion = (parsed: Readonly<Record<string, unknown>>, version: number): boolean =>
  typeof parsed.version === 'number' && parsed.version > version;

export const parseProgress = (raw: string | null): Parsed<Progress> => {
  const parsed = parseObject(raw);
  if (!parsed) return { kind: 'value', value: emptyProgress() };
  if (isFromNewerVersion(parsed, PROGRESS_VERSION)) return { kind: 'newer' };
  if (parsed.version !== PROGRESS_VERSION || !isRecord(parsed.marks))
    return { kind: 'value', value: emptyProgress() };
  const marks = normalizeMarks(parsed.marks);
  const place = Object.hasOwn(parsed, 'place') ? toPlace(parsed.place) : undefined;
  return {
    kind: 'value',
    value: place ? { version: 1, marks, place } : { version: 1, marks },
  };
};

export const parseReading = (raw: string | null): Parsed<Reading> => {
  const parsed = parseObject(raw);
  if (!parsed) return { kind: 'value', value: emptyReading() };
  if (isFromNewerVersion(parsed, READING_VERSION)) return { kind: 'newer' };
  if (parsed.version !== READING_VERSION || !isRecord(parsed.seconds))
    return { kind: 'value', value: emptyReading() };
  return { kind: 'value', value: { version: 1, seconds: normalizeSeconds(parsed.seconds) } };
};

const laterPlace = (left: Place | undefined, right: Place | undefined): Place | undefined => {
  if (!left) return right;
  if (!right) return left;
  return right.at > left.at ? right : left;
};

const bothKeys = (left: object, right: object): ReadonlySet<string> =>
  new Set([...Object.keys(left), ...Object.keys(right)]);

const mergedMarks = (left: Marks, right: Marks): Marks => {
  const entries: [string, readonly string[]][] = [];
  for (const lesson of bothKeys(left, right)) {
    const names = isLessonKey(lesson)
      ? unique([...(left[lesson] ?? []), ...(right[lesson] ?? [])]).filter((name) =>
          CHECK_NAME.test(name),
        )
      : [];
    if (names.length > 0) entries.push([lesson, names]);
  }
  return Object.fromEntries(entries);
};

export const mergeProgress = (left: Progress, right: Progress): Progress => {
  const marks = mergedMarks(left.marks, right.marks);
  const place = laterPlace(left.place, right.place);
  return place ? { version: 1, marks, place } : { version: 1, marks };
};

export const mergeReading = (left: Reading, right: Reading): Reading => {
  const entries: [string, number][] = [];
  for (const lesson of bothKeys(left.seconds, right.seconds)) {
    const seconds = Math.max(left.seconds[lesson] ?? 0, right.seconds[lesson] ?? 0);
    if (isLessonKey(lesson) && seconds > 0) entries.push([lesson, seconds]);
  }
  return { version: 1, seconds: Object.fromEntries(entries) };
};

const samePlace = (left: Place | undefined, right: Place | undefined): boolean => {
  if (!left || !right) return left === right;
  return (
    left.stage === right.stage &&
    left.at === right.at &&
    left.section?.anchor === right.section?.anchor &&
    left.section?.number === right.section?.number
  );
};

const sameNames = (left: readonly string[] = [], right: readonly string[] = []): boolean => {
  const names = new Set(left);
  return names.size === right.length && right.every((name) => names.has(name));
};

export const sameProgress = (left: Progress, right: Progress): boolean =>
  [...bothKeys(left.marks, right.marks)].every((lesson) =>
    sameNames(left.marks[lesson], right.marks[lesson]),
  ) && samePlace(left.place, right.place);

export const sameReading = (left: Reading, right: Reading): boolean =>
  [...bothKeys(left.seconds, right.seconds)].every(
    (lesson) => (left.seconds[lesson] ?? 0) === (right.seconds[lesson] ?? 0),
  );

export const setMark = (
  progress: Progress,
  lesson: string,
  name: string,
  on: boolean,
): Progress => {
  if (!isKnownLesson(lesson)) return progress;
  const current = progress.marks[lesson] ?? [];
  const next = on ? unique([...current, name]) : current.filter((item) => item !== name);
  const entries: [string, readonly string[]][] = Object.entries(progress.marks)
    .filter(([id]) => id !== lesson)
    .map(([id, names]) => [id, names]);
  if (next.length > 0) entries.push([lesson, next]);
  const marks = Object.fromEntries(entries);
  return progress.place ? { version: 1, marks, place: progress.place } : { version: 1, marks };
};

export const addReadingSeconds = (times: Times, lesson: string, seconds: number): Times => {
  if (seconds <= 0) return times;
  return { ...times, [lesson]: (times[lesson] ?? 0) + seconds };
};

export const doneStages = (
  progress: Progress,
  checks: Readonly<Record<string, readonly string[]>> = LESSON_CHECKS,
): ReadonlySet<string> => {
  const done = new Set<string>();
  for (const [lesson, names] of Object.entries(checks)) {
    const marked = new Set(progress.marks[lesson] ?? []);
    if (names.length > 0 && names.every((name) => marked.has(name))) done.add(lesson);
  }
  return done;
};
