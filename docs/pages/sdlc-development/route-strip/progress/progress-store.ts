// Browser storage access for reader progress: every failure comes back as a value, never as an exception.
import {
  blockedResult,
  emptyProgress,
  emptyReading,
  failedResult,
  fullResult,
  mergeProgress,
  mergeReading,
  newerResult,
  okResult,
  type Parsed,
  parseProgress,
  parseReading,
  type Progress,
  PROGRESS_KEY,
  type Reading,
  READING_KEY,
  sameProgress,
  sameReading,
  setMark,
  type StoreFailure,
  type StoreResult,
} from './progress.ts';
import {
  convertLegacyProgress,
  isLegacyProgressKey,
  isLegacyReadingKey,
  parseLegacyProgress,
  parseLegacyReading,
} from './progress-legacy.ts';

export type StorageArea = Readonly<{
  readonly length: number;
  key: (index: number) => string | null;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}>;

export const safeStorage = (): Storage | null => {
  try {
    // Where the platform has no localStorage at all the global is undefined, and callers
    // compare the result with null: the contract stays `Storage | null`.
    const host: { localStorage?: Storage | null } = globalThis;
    return host.localStorage ?? null;
  } catch {
    return null;
  }
};

const readStored = (store: StorageArea | null, key: string): StoreResult<string | null> => {
  if (!store) return blockedResult(null);
  try {
    return okResult(store.getItem(key));
  } catch {
    return blockedResult(null);
  }
};

const QUOTA_ERROR_NAMES = new Set(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']);

const isFullError = (error: unknown): boolean =>
  error instanceof Error && (QUOTA_ERROR_NAMES.has(error.name) || /quota/iu.test(error.message));

const writeStored = (
  store: StorageArea | null,
  key: string,
  value: string,
): StoreResult<string> => {
  if (!store) return blockedResult(value);
  try {
    store.setItem(key, value);
    return okResult(value);
  } catch (error) {
    return isFullError(error) ? fullResult(value) : blockedResult(value);
  }
};

const removeStored = (store: StorageArea | null, key: string): StoreResult<null> => {
  if (!store) return blockedResult(null);
  try {
    store.removeItem(key);
    return okResult(null);
  } catch (error) {
    return isFullError(error) ? fullResult(null) : blockedResult(null);
  }
};

const collectKeys = (store: StorageArea): string[] => {
  const keys: string[] = [];
  for (let index = 0; index < store.length; index += 1) {
    const key = store.key(index);
    if (key !== null) keys.push(key);
  }
  return keys;
};

const listKeys = (store: StorageArea | null): StoreResult<readonly string[]> => {
  if (!store) return blockedResult([]);
  try {
    return okResult(collectKeys(store));
  } catch {
    return blockedResult([]);
  }
};

type ValueSpec<T> = Readonly<{
  key: string;
  parse: (raw: string | null) => Parsed<T>;
  merge: (left: T, right: T) => T;
  same: (left: T, right: T) => boolean;
  empty: () => T;
  isLegacyKey: (key: string) => boolean;
  parseLegacy: (raw: string) => T | null;
}>;

const readValue = <T>(spec: ValueSpec<T>, store: StorageArea | null): StoreResult<T> => {
  const raw = readStored(store, spec.key);
  if (!raw.ok) return blockedResult(spec.empty());
  const parsed = spec.parse(raw.value);
  if (parsed.kind === 'newer') return newerResult(spec.empty());
  return okResult(parsed.value);
};

const saveValue = <T>(spec: ValueSpec<T>, store: StorageArea | null, value: T): StoreResult<T> => {
  const stored = spec.merge(spec.empty(), value);
  const written = writeStored(store, spec.key, JSON.stringify(stored));
  if (!written.ok) return failedResult(written.reason, stored);
  const readBack = readValue(spec, store);
  if (!readBack.ok) return failedResult(readBack.reason, stored);
  if (!spec.same(readBack.value, stored)) return blockedResult(stored);
  return okResult(stored);
};

/** What a load needs to read, merge and store one kind of progress value. */
interface LoadContext<T> {
  spec: ValueSpec<T>;
  store: StorageArea | null;
}

/** One legacy key during load: skip it, merge it into the current value, or stop with a result. */
type LoadStep<T> =
  | Readonly<{ kind: 'skip' }>
  | Readonly<{ kind: 'merged'; value: T }>
  | Readonly<{ kind: 'result'; result: StoreResult<T> }>;

const mergeLegacy = <T>(ctx: LoadContext<T>, key: string, current: T): LoadStep<T> => {
  const raw = readStored(ctx.store, key);
  if (!raw.ok) return { kind: 'result', result: blockedResult(current) };
  if (raw.value === null) return { kind: 'skip' };
  const legacy = ctx.spec.parseLegacy(raw.value);
  if (legacy === null) return { kind: 'skip' };
  const merged = ctx.spec.merge(current, legacy);
  const saved = saveValue(ctx.spec, ctx.store, merged);
  if (!saved.ok) return { kind: 'result', result: failedResult(saved.reason, merged) };
  const removed = removeStored(ctx.store, key);
  if (!removed.ok) return { kind: 'result', result: failedResult(removed.reason, merged) };
  return { kind: 'merged', value: merged };
};

const mergeLegacyKeys = <T>(
  ctx: LoadContext<T>,
  keys: readonly string[],
  start: T,
): StoreResult<T> => {
  let current = start;
  for (const key of keys) {
    const step = mergeLegacy(ctx, key, current);
    if (step.kind === 'result') return step.result;
    if (step.kind === 'merged') current = step.value;
  }
  return okResult(current);
};

const loadValue = <T>(spec: ValueSpec<T>, store: StorageArea | null): StoreResult<T> => {
  const base = readValue(spec, store);
  if (!base.ok) return base;
  const keys = listKeys(store);
  if (!keys.ok) return blockedResult(base.value);
  const ctx = { spec, store };
  return mergeLegacyKeys(ctx, keys.value.filter(spec.isLegacyKey).sort(), base.value);
};

const legacyProgress = (raw: string): Progress | null => {
  const legacy = parseLegacyProgress(raw);
  return legacy ? { version: 1, marks: convertLegacyProgress(legacy) } : null;
};

const legacyReading = (raw: string): Reading | null => {
  const seconds = parseLegacyReading(raw);
  return seconds ? { version: 1, seconds } : null;
};

const progressSpec: ValueSpec<Progress> = {
  key: PROGRESS_KEY,
  parse: parseProgress,
  merge: mergeProgress,
  same: sameProgress,
  empty: emptyProgress,
  isLegacyKey: isLegacyProgressKey,
  parseLegacy: legacyProgress,
};

const readingSpec: ValueSpec<Reading> = {
  key: READING_KEY,
  parse: parseReading,
  merge: mergeReading,
  same: sameReading,
  empty: emptyReading,
  isLegacyKey: isLegacyReadingKey,
  parseLegacy: legacyReading,
};

export const saveProgress = (
  store: StorageArea | null,
  progress: Progress,
): StoreResult<Progress> => saveValue(progressSpec, store, progress);

export const loadProgress = (store: StorageArea | null): StoreResult<Progress> =>
  loadValue(progressSpec, store);

export const saveReading = (store: StorageArea | null, reading: Reading): StoreResult<Reading> =>
  saveValue(readingSpec, store, reading);

export const loadReading = (store: StorageArea | null): StoreResult<Reading> =>
  loadValue(readingSpec, store);

/** The strongest reason why a group of storage results failed, or null when all succeeded. */
export const failureReason = (...results: readonly StoreResult<unknown>[]): StoreFailure | null => {
  const reasons = results.flatMap((result) => (result.ok ? [] : [result.reason]));
  if (reasons.includes('newer')) return 'newer';
  if (reasons.includes('full')) return 'full';
  return reasons.length > 0 ? 'blocked' : null;
};

export type WriteResult = Readonly<{ ok: true }> | Readonly<{ ok: false; reason: StoreFailure }>;

/** Write marks and reading time together or not at all; a newer stored version is never touched. */
export const writeProgressState = (
  store: StorageArea | null,
  progress: Progress,
  reading: Reading,
): WriteResult => {
  const currentProgress = loadProgress(store);
  if (!currentProgress.ok) return { ok: false, reason: currentProgress.reason };
  const currentReading = loadReading(store);
  if (!currentReading.ok) return { ok: false, reason: currentReading.reason };
  const savedProgress = saveProgress(store, progress);
  if (!savedProgress.ok) return { ok: false, reason: savedProgress.reason };
  const savedReading = saveReading(store, reading);
  if (savedReading.ok) return { ok: true };
  saveProgress(store, currentProgress.value);
  return { ok: false, reason: savedReading.reason };
};

export const setProgressMark = (
  store: StorageArea | null,
  lesson: string,
  name: string,
  on: boolean,
): StoreResult<Progress> => {
  const loaded = loadProgress(store);
  if (!loaded.ok && loaded.reason === 'newer') return loaded;
  const next = setMark(loaded.value, lesson, name, on);
  if (!loaded.ok) return failedResult(loaded.reason, next);
  return saveProgress(store, next);
};

export const resetProgress = (store: StorageArea | null): StoreResult<Progress> => {
  if (!store) return blockedResult(emptyProgress());
  const loaded = loadProgress(store);
  if (!loaded.ok) return loaded;
  const removed = removeStored(store, PROGRESS_KEY);
  if (!removed.ok) return failedResult(removed.reason, loaded.value);
  return okResult(emptyProgress());
};

/** A mark set on this page. */
export const PROGRESS_EVENT = 'course-route:update';

/** Where the change was made: only a mark set on this page may be celebrated. */
export type ProgressSource = 'here' | 'elsewhere';

/** Marks changed on this page or in another tab; a page restored by the Back button re-reads storage as well. */
export const subscribeProgress = (listener: (source: ProgressSource) => void): void => {
  addEventListener(PROGRESS_EVENT, () => {
    listener('here');
  });
  addEventListener('pageshow', (event) => {
    // An ordinary load fires this event too, and the page has just read the storage.
    if (event.persisted) listener('elsewhere');
  });
  addEventListener('storage', (event) => {
    if (event.key === PROGRESS_KEY || event.key === null) listener('elsewhere');
  });
};
