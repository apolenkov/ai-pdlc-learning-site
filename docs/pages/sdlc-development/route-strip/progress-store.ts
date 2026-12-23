// Browser storage access for reader progress: every failure comes back as a value, never as an exception.
import {
  blockedResult,
  emptyProgress,
  emptyReading,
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
    return globalThis.localStorage ?? null;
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

const writeStored = (
  store: StorageArea | null,
  key: string,
  value: string,
): StoreResult<string> => {
  if (!store) return blockedResult(value);
  try {
    store.setItem(key, value);
    return okResult(value);
  } catch {
    return blockedResult(value);
  }
};

const removeStored = (store: StorageArea | null, key: string): StoreResult<null> => {
  if (!store) return blockedResult(null);
  try {
    store.removeItem(key);
    return okResult(null);
  } catch {
    return blockedResult(null);
  }
};

const listKeys = (store: StorageArea | null): StoreResult<readonly string[]> => {
  if (!store) return blockedResult([]);
  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key !== null) keys.push(key);
    }
    return okResult(keys);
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
  if (!written.ok) return blockedResult(stored);
  const readBack = readValue(spec, store);
  if (!readBack.ok || !spec.same(readBack.value, stored)) return blockedResult(stored);
  return okResult(stored);
};

const loadValue = <T>(spec: ValueSpec<T>, store: StorageArea | null): StoreResult<T> => {
  const base = readValue(spec, store);
  if (!base.ok) return base;
  let current = base.value;
  const keys = listKeys(store);
  if (!keys.ok) return blockedResult(current);
  for (const key of keys.value.filter(spec.isLegacyKey).sort()) {
    const raw = readStored(store, key);
    if (!raw.ok) return blockedResult(current);
    if (raw.value === null) continue;
    const legacy = spec.parseLegacy(raw.value);
    if (!legacy) continue;
    const merged = spec.merge(current, legacy);
    const saved = saveValue(spec, store, merged);
    if (!saved.ok) return blockedResult(merged);
    const removed = removeStored(store, key);
    if (!removed.ok) return blockedResult(merged);
    current = merged;
  }
  return okResult(current);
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

export const setProgressMark = (
  store: StorageArea | null,
  lesson: string,
  name: string,
  on: boolean,
): StoreResult<Progress> => {
  const loaded = loadProgress(store);
  if (!loaded.ok && loaded.reason === 'newer') return loaded;
  const next = setMark(loaded.value, lesson, name, on);
  if (!loaded.ok) return blockedResult(next);
  return saveProgress(store, next);
};

export const resetProgress = (store: StorageArea | null): StoreResult<Progress> => {
  if (!store) return blockedResult(emptyProgress());
  const loaded = loadProgress(store);
  if (!loaded.ok) return loaded;
  const removed = removeStored(store, PROGRESS_KEY);
  if (!removed.ok) return blockedResult(loaded.value);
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
