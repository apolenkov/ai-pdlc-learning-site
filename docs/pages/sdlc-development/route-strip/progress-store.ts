// Browser storage access for reader progress: every failure comes back as a value, never as an exception.
import {
  PROGRESS_KEY,
  READING_KEY,
  blockedResult,
  emptyProgress,
  emptyReading,
  mergeProgress,
  mergeReading,
  newerResult,
  okResult,
  parseProgress,
  parseReading,
  sameProgress,
  sameReading,
  setMark,
  type Progress,
  type Reading,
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
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export const memoryStorage = (initial: Readonly<Record<string, string>> = {}): StorageArea => {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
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

type Parsed<T> = Readonly<{ kind: 'value'; value: T }> | Readonly<{ kind: 'newer' }>;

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

const BLOCKED_MESSAGE =
  'Saving is unavailable in this browser. Progress and reading time last only on this page until you close it';
const NEWER_MESSAGE = 'Your marks were saved by a newer version of the course. Reload the page';

export const storageNotice = (reason: StoreFailure | null): string | null =>
  reason === null ? null : reason === 'newer' ? NEWER_MESSAGE : BLOCKED_MESSAGE;

type Notice = {
  textContent: string | null;
  hidden?: boolean | string;
};

const noticeReasons = new WeakMap<Notice, Map<string, StoreFailure>>();

/** One visible storage message per page: several consumers may report and clear their own reason. */
export const showStorageNotice = (
  notice: Notice,
  owner: string,
  reason: StoreFailure | null,
): void => {
  let reasons = noticeReasons.get(notice);
  if (!reasons) {
    reasons = new Map();
    noticeReasons.set(notice, reasons);
  }
  if (reason === null) reasons.delete(owner);
  else reasons.set(owner, reason);
  const active: StoreFailure | null = [...reasons.values()].includes('newer')
    ? 'newer'
    : reasons.size > 0
      ? 'blocked'
      : null;
  const text = storageNotice(active);
  notice.textContent = text;
  if ('hidden' in notice) notice.hidden = text === null;
};

export const storageNoticeElement = (
  doc: Document,
  section: Element,
  after: Element,
): HTMLElement => {
  const existing = section.querySelector<HTMLElement>('[data-storage-notice]');
  if (existing) return existing;
  const notice = doc.createElement('p');
  notice.className = 'check__notice';
  notice.setAttribute('role', 'status');
  notice.dataset['storageNotice'] = '';
  notice.hidden = true;
  after.after(notice);
  return notice;
};

/** Marks changed locally or in another tab; a restored page re-reads storage as well. */
export const PROGRESS_EVENT = 'course-route:update';

export const subscribeProgress = (listener: () => void): void => {
  addEventListener(PROGRESS_EVENT, listener);
  addEventListener('pageshow', listener);
  addEventListener('storage', (event) => {
    if (event.key === PROGRESS_KEY || event.key === null) listener();
  });
};
