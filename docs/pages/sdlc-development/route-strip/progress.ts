// Reader progress lives only in this browser: marks by permanent check name and reading time by lesson.
import routeChecks from '../guides/route-checks.json' with { type: 'json' };

export const PROGRESS_KEY = 'ai-pdlc-learning:progress';
export const READING_KEY = 'ai-pdlc-learning:reading-time';
const PROGRESS_VERSION = 1;
const READING_VERSION = 1;

export type Place = Readonly<{
  stage: string;
  section?: Readonly<{ anchor: string; number: number }>;
  at: number;
}>;
export type Marks = Readonly<Record<string, readonly string[]>>;
export type Progress = Readonly<{ version: 1; marks: Marks; place?: Place }>;
export type Times = Readonly<Record<string, number>>;
export type Reading = Readonly<{ version: 1; seconds: Times }>;
export type StoreFailure = 'blocked' | 'newer';
export type StoreResult<T> =
  Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; reason: StoreFailure; value: T }>;

export const LESSON_CHECKS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  Object.entries(routeChecks),
);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const unique = (items: readonly string[]): string[] => [...new Set(items)];
const checkName = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const anchor = /^[a-z0-9-]+$/u;

export const isKnownLesson = (lesson: string): boolean => Object.hasOwn(LESSON_CHECKS, lesson);

export const emptyProgress = (): Progress => ({ version: 1, marks: {} });
export const emptyReading = (): Reading => ({ version: 1, seconds: {} });

const normalizeMarks = (value: unknown): Marks | null => {
  if (!isRecord(value)) return null;
  const entries: [string, readonly string[]][] = [];
  for (const [lesson, marks] of Object.entries(value)) {
    if (!isKnownLesson(lesson)) continue;
    if (!Array.isArray(marks) || !marks.every(isString)) return null;
    const valid = unique(marks).filter((name) => checkName.test(name));
    if (valid.length > 0) entries.push([lesson, valid]);
  }
  return Object.fromEntries(entries);
};

const normalizeSeconds = (value: unknown): Times | null => {
  if (!isRecord(value)) return null;
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(value)) {
    if (!isKnownLesson(lesson)) continue;
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return null;
    entries.push([lesson, seconds]);
  }
  return Object.fromEntries(entries);
};

const toPlace = (value: unknown): Place | undefined => {
  if (!isRecord(value)) return undefined;
  const { stage, at, section } = value;
  if (
    typeof stage !== 'string' ||
    !isKnownLesson(stage) ||
    typeof at !== 'number' ||
    !Number.isFinite(at) ||
    at < 0
  )
    return undefined;
  if (!Object.hasOwn(value, 'section')) return { stage, at };
  if (
    !isRecord(section) ||
    typeof section.anchor !== 'string' ||
    !anchor.test(section.anchor) ||
    typeof section.number !== 'number' ||
    !Number.isInteger(section.number) ||
    section.number < 0
  )
    return undefined;
  return { stage, at, section: { anchor: section.anchor, number: section.number } };
};

export type ParsedProgress =
  Readonly<{ kind: 'value'; value: Progress }> | Readonly<{ kind: 'newer' }>;
export type ParsedReading =
  Readonly<{ kind: 'value'; value: Reading }> | Readonly<{ kind: 'newer' }>;

const parseObject = (raw: string | null): Readonly<Record<string, unknown>> | null => {
  if (raw === null || raw === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const parseProgress = (raw: string | null): ParsedProgress => {
  const parsed = parseObject(raw);
  if (!parsed) return { kind: 'value', value: emptyProgress() };
  if (typeof parsed.version === 'number' && parsed.version > PROGRESS_VERSION)
    return { kind: 'newer' };
  if (parsed.version !== PROGRESS_VERSION) return { kind: 'value', value: emptyProgress() };
  const marks = normalizeMarks(parsed.marks);
  if (marks === null) return { kind: 'value', value: emptyProgress() };
  if (!Object.hasOwn(parsed, 'place')) return { kind: 'value', value: { version: 1, marks } };
  const place = toPlace(parsed.place);
  if (place === undefined) return { kind: 'value', value: emptyProgress() };
  return { kind: 'value', value: { version: 1, marks, place } };
};

export const parseReading = (raw: string | null): ParsedReading => {
  const parsed = parseObject(raw);
  if (!parsed) return { kind: 'value', value: emptyReading() };
  if (typeof parsed.version === 'number' && parsed.version > READING_VERSION)
    return { kind: 'newer' };
  if (parsed.version !== READING_VERSION) return { kind: 'value', value: emptyReading() };
  const seconds = normalizeSeconds(parsed.seconds);
  if (seconds === null) return { kind: 'value', value: emptyReading() };
  return { kind: 'value', value: { version: 1, seconds } };
};

const laterPlace = (left: Place | undefined, right: Place | undefined): Place | undefined => {
  if (!left) return right;
  if (!right) return left;
  return right.at > left.at ? right : left;
};

export const mergeProgress = (left: Progress, right: Progress): Progress => {
  const entries: [string, readonly string[]][] = [];
  for (const lesson of Object.keys(LESSON_CHECKS)) {
    const names = unique([...(left.marks[lesson] ?? []), ...(right.marks[lesson] ?? [])]);
    if (names.length > 0) entries.push([lesson, names]);
  }
  const marks = Object.fromEntries(entries);
  const place = laterPlace(left.place, right.place);
  return place ? { version: 1, marks, place } : { version: 1, marks };
};

export const mergeReading = (left: Reading, right: Reading): Reading => {
  const entries: [string, number][] = [];
  for (const lesson of Object.keys(LESSON_CHECKS)) {
    const seconds = Math.max(left.seconds[lesson] ?? 0, right.seconds[lesson] ?? 0);
    if (seconds > 0) entries.push([lesson, seconds]);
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
  Object.keys(LESSON_CHECKS).every((lesson) =>
    sameNames(left.marks[lesson], right.marks[lesson]),
  ) && samePlace(left.place, right.place);

export const sameReading = (left: Reading, right: Reading): boolean =>
  Object.keys(LESSON_CHECKS).every(
    (lesson) => (left.seconds[lesson] ?? 0) === (right.seconds[lesson] ?? 0),
  );

export const toggleMark = (progress: Progress, lesson: string, name: string): Progress => {
  if (!isKnownLesson(lesson)) return progress;
  const current = progress.marks[lesson] ?? [];
  const next = current.includes(name)
    ? current.filter((item) => item !== name)
    : unique([...current, name]);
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
    if (names.length === 0) continue;
    const marked = new Set(progress.marks[lesson] ?? []);
    if (names.every((name) => marked.has(name))) done.add(lesson);
  }
  return done;
};

export const hasMarks = ({ marks }: Progress): boolean =>
  Object.values(marks).some((names) => names.length > 0);
