// Browser storage access for reader progress: every failure comes back as a value, never as an exception.
import {
  PROGRESS_KEY,
  READING_KEY,
  emptyProgress,
  emptyReading,
  mergeProgress,
  mergeReading,
  parseProgress,
  parseReading,
  sameProgress,
  sameReading,
  toggleMark,
  type Progress,
  type Reading,
  type StoreFailure,
  type StoreResult,
} from './progress.ts';
import {
  convertLegacyProgress,
  convertLegacyReading,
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
  if (!store) return { ok: false, reason: 'blocked', value: null };
  try {
    return { ok: true, value: store.getItem(key) };
  } catch {
    return { ok: false, reason: 'blocked', value: null };
  }
};

const writeStored = (
  store: StorageArea | null,
  key: string,
  value: string,
): StoreResult<string> => {
  if (!store) return { ok: false, reason: 'blocked', value };
  try {
    store.setItem(key, value);
    return { ok: true, value };
  } catch {
    return { ok: false, reason: 'blocked', value };
  }
};

const removeStored = (store: StorageArea | null, key: string): StoreResult<null> => {
  if (!store) return { ok: false, reason: 'blocked', value: null };
  try {
    store.removeItem(key);
    return { ok: true, value: null };
  } catch {
    return { ok: false, reason: 'blocked', value: null };
  }
};

const listKeys = (store: StorageArea | null): StoreResult<readonly string[]> => {
  if (!store) return { ok: false, reason: 'blocked', value: [] };
  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key !== null) keys.push(key);
    }
    return { ok: true, value: keys };
  } catch {
    return { ok: false, reason: 'blocked', value: [] };
  }
};

export const readProgressValue = (store: StorageArea | null): StoreResult<Progress> => {
  const raw = readStored(store, PROGRESS_KEY);
  if (!raw.ok) return { ok: false, reason: 'blocked', value: emptyProgress() };
  const parsed = parseProgress(raw.value);
  if (parsed.kind === 'newer') return { ok: false, reason: 'newer', value: emptyProgress() };
  return { ok: true, value: parsed.value };
};

export const saveProgress = (
  store: StorageArea | null,
  progress: Progress,
): StoreResult<Progress> => {
  const value = mergeProgress(emptyProgress(), progress);
  const written = writeStored(store, PROGRESS_KEY, JSON.stringify(value));
  if (!written.ok) return { ok: false, reason: 'blocked', value };
  const readBack = readProgressValue(store);
  if (!readBack.ok || !sameProgress(readBack.value, value))
    return { ok: false, reason: 'blocked', value };
  return { ok: true, value };
};

export const readReadingValue = (store: StorageArea | null): StoreResult<Reading> => {
  const raw = readStored(store, READING_KEY);
  if (!raw.ok) return { ok: false, reason: 'blocked', value: emptyReading() };
  const parsed = parseReading(raw.value);
  if (parsed.kind === 'newer') return { ok: false, reason: 'newer', value: emptyReading() };
  return { ok: true, value: parsed.value };
};

export const saveReading = (store: StorageArea | null, reading: Reading): StoreResult<Reading> => {
  const value = mergeReading(emptyReading(), reading);
  const written = writeStored(store, READING_KEY, JSON.stringify(value));
  if (!written.ok) return { ok: false, reason: 'blocked', value };
  const readBack = readReadingValue(store);
  if (!readBack.ok || !sameReading(readBack.value, value))
    return { ok: false, reason: 'blocked', value };
  return { ok: true, value };
};

export const loadProgress = (store: StorageArea | null): StoreResult<Progress> => {
  const base = readProgressValue(store);
  if (!base.ok) return base;
  let current = base.value;
  const keys = listKeys(store);
  if (!keys.ok) return { ok: false, reason: 'blocked', value: current };
  for (const key of keys.value.filter(isLegacyProgressKey).sort()) {
    const raw = readStored(store, key);
    if (!raw.ok) return { ok: false, reason: 'blocked', value: current };
    if (raw.value === null) continue;
    const legacy = parseLegacyProgress(raw.value);
    if (!legacy) continue;
    const merged = mergeProgress(current, { version: 1, marks: convertLegacyProgress(legacy) });
    const saved = saveProgress(store, merged);
    if (!saved.ok) return { ok: false, reason: saved.reason, value: merged };
    const removed = removeStored(store, key);
    if (!removed.ok) return { ok: false, reason: 'blocked', value: merged };
    current = merged;
  }
  return { ok: true, value: current };
};

export const loadReading = (store: StorageArea | null): StoreResult<Reading> => {
  const base = readReadingValue(store);
  if (!base.ok) return base;
  let current = base.value;
  const keys = listKeys(store);
  if (!keys.ok) return { ok: false, reason: 'blocked', value: current };
  for (const key of keys.value.filter(isLegacyReadingKey).sort()) {
    const raw = readStored(store, key);
    if (!raw.ok) return { ok: false, reason: 'blocked', value: current };
    if (raw.value === null) continue;
    const legacy = parseLegacyReading(raw.value);
    if (!legacy) continue;
    const merged = mergeReading(current, {
      version: 1,
      seconds: convertLegacyReading(legacy),
    });
    const saved = saveReading(store, merged);
    if (!saved.ok) return { ok: false, reason: saved.reason, value: merged };
    const removed = removeStored(store, key);
    if (!removed.ok) return { ok: false, reason: 'blocked', value: merged };
    current = merged;
  }
  return { ok: true, value: current };
};

export const toggleProgressMark = (
  store: StorageArea | null,
  lesson: string,
  name: string,
): StoreResult<Progress> => {
  const loaded = loadProgress(store);
  if (!loaded.ok && loaded.reason === 'newer') return loaded;
  const next = toggleMark(loaded.value, lesson, name);
  if (!loaded.ok) return { ok: false, reason: 'blocked', value: next };
  return saveProgress(store, next);
};

export const resetProgress = (store: StorageArea | null): StoreResult<Progress> => {
  if (!store) return { ok: false, reason: 'blocked', value: emptyProgress() };
  const loaded = loadProgress(store);
  if (!loaded.ok) return loaded;
  const keys = listKeys(store);
  if (!keys.ok) return { ok: false, reason: 'blocked', value: loaded.value };
  const removedPrimary = removeStored(store, PROGRESS_KEY);
  if (!removedPrimary.ok) return { ok: false, reason: 'blocked', value: loaded.value };
  for (const key of keys.value.filter(isLegacyProgressKey)) {
    const raw = readStored(store, key);
    if (!raw.ok) return { ok: false, reason: 'blocked', value: loaded.value };
    if (raw.value === null || !parseLegacyProgress(raw.value)) continue;
    const removed = removeStored(store, key);
    if (!removed.ok) return { ok: false, reason: 'blocked', value: loaded.value };
  }
  return { ok: true, value: emptyProgress() };
};

const BLOCKED_MESSAGE =
  'Saving is unavailable in this browser. Progress and reading time last only on this page until you close it';
const NEWER_MESSAGE = 'Your marks were saved by a newer version of the course. Reload the page';

export const storageNotice = (reason: StoreFailure | null): string | null =>
  reason === null ? null : reason === 'newer' ? NEWER_MESSAGE : BLOCKED_MESSAGE;

export type ProgressView = Readonly<{ value: Progress; notice: StoreFailure | null }>;
export type ProgressSession = Readonly<{
  load: () => ProgressView;
  toggle: (lesson: string, name: string) => ProgressView;
  reset: () => ProgressView;
}>;

export const createProgressSession = (store: StorageArea | null): ProgressSession => {
  let memory: StorageArea | null = null;
  let notice: StoreFailure | null = store === null ? 'blocked' : null;
  const remember = (value: Progress): StorageArea => {
    const area = memoryStorage();
    saveProgress(area, value);
    memory = area;
    return area;
  };
  const load = (): ProgressView => {
    if (memory) return { value: loadProgress(memory).value, notice: 'blocked' };
    if (!store) return { value: emptyProgress(), notice: 'blocked' };
    const result = loadProgress(store);
    if (result.ok) {
      notice = null;
      return { value: result.value, notice };
    }
    if (result.reason === 'newer') {
      notice = 'newer';
      return { value: result.value, notice };
    }
    notice = 'blocked';
    remember(result.value);
    return { value: result.value, notice };
  };
  const toggle = (lesson: string, name: string): ProgressView => {
    if (memory) return { value: toggleProgressMark(memory, lesson, name).value, notice: 'blocked' };
    if (!store) {
      const area = remember(emptyProgress());
      return { value: toggleProgressMark(area, lesson, name).value, notice: 'blocked' };
    }
    const result = toggleProgressMark(store, lesson, name);
    if (result.ok) {
      notice = null;
      return { value: result.value, notice };
    }
    if (result.reason === 'newer') {
      notice = 'newer';
      return { value: result.value, notice };
    }
    notice = 'blocked';
    remember(result.value);
    return { value: result.value, notice };
  };
  const reset = (): ProgressView => {
    if (memory) return { value: resetProgress(memory).value, notice: 'blocked' };
    if (!store) return { value: emptyProgress(), notice: 'blocked' };
    const result = resetProgress(store);
    if (result.ok) {
      notice = null;
      return { value: result.value, notice };
    }
    if (result.reason === 'newer') {
      notice = 'newer';
      return { value: result.value, notice };
    }
    notice = 'blocked';
    return { value: result.value, notice };
  };
  return { load, toggle, reset };
};
