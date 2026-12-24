import type { TestContext } from 'node:test';

import type { StorageArea } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-store.ts';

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

/** A store that keeps something else than what it was given under one key. */
export const corruptingStorage = (
  base: StorageArea,
  spoiled: string,
  kept: unknown,
): StorageArea => ({
  get length() {
    return base.length;
  },
  key: (index) => base.key(index),
  getItem: (key) => base.getItem(key),
  setItem: (key, value) => {
    base.setItem(key, key === spoiled ? JSON.stringify(kept) : value);
  },
  removeItem: (key) => {
    base.removeItem(key);
  },
});

/** Browser globals of a page, restored when the test ends. */
export const useGlobals = (t: TestContext, values: Readonly<Record<string, unknown>>): void => {
  for (const [name, value] of Object.entries(values)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() =>
      previous
        ? Object.defineProperty(globalThis, name, previous)
        : Reflect.deleteProperty(globalThis, name),
    );
  }
};

/** The window events of a page, restored when the test ends. */
export const useWindowEvents = (t: TestContext): EventTarget => {
  const events = new EventTarget();
  useGlobals(t, {
    addEventListener: events.addEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  });
  return events;
};
