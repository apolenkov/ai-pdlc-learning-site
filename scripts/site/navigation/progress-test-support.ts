import type { StorageArea } from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';

/** Browser storage kept in memory, so a test can read back what the page wrote. */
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

/** The event another tab causes; a null key means the whole storage was cleared. */
export const storageEvent = (key: string | null): Event =>
  Object.defineProperty(new Event('storage'), 'key', { value: key });

/** The event of an ordinary load, or of a page restored by the Back button. */
export const pageShowEvent = (persisted: boolean): Event =>
  Object.defineProperty(new Event('pageshow'), 'persisted', { value: persisted });
