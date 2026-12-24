import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mountPlace } from '../../../../docs/pages/sdlc-development/route-strip/place.ts';
import {
  LESSON_CHECKS,
  PROGRESS_KEY,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import { loadProgress } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-store.ts';
import { memoryStorage } from '../progress/progress-test-support.ts';

type TocEntry = Readonly<{ href: string; current?: boolean }>;

const fakeToc = (entries: readonly TocEntry[]) => {
  let current = entries;
  const attrOf = (entry: TocEntry, name: string): string | null => {
    if (name === 'href') return entry.href;
    return name === 'aria-current' && entry.current === true ? 'location' : null;
  };
  return {
    querySelectorAll: () =>
      current.map((entry) => ({
        getAttribute: (name: string) => attrOf(entry, name),
      })),
    setCurrent: (index: number) => {
      current = entries.map((entry, at) => ({ href: entry.href, current: at === index }));
    },
  };
};

const fakeDoc = (stage: string, toc: object | null = null, map = false) => {
  const listeners: (() => void)[] = [];
  const doc = {
    body: { dataset: { stage } },
    getElementById: (id: string) => {
      if (id === 'course-map') return map ? {} : null;
      return id === 'step-toc' ? toc : null;
    },
    addEventListener: (type: string, listener: () => void) => {
      if (type === 'course-route:section') listeners.push(listener);
    },
  };
  return { doc, listeners };
};

await test('opening a lesson remembers its stage and current section and keeps the marks', () => {
  const checks = LESSON_CHECKS['1'] ?? [];
  const store = memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({ version: 1, marks: { '1': checks } }),
  });
  const toc = fakeToc([{ href: '#step-01' }, { href: '#step-02', current: true }]);
  const { doc } = fakeDoc('1', toc);
  Reflect.apply(mountPlace, undefined, [doc, { store, now: () => 500 }]);
  assert.deepEqual(loadProgress(store).value, {
    version: 1,
    marks: { '1': checks },
    place: { stage: '1', at: 500, section: { anchor: 'step-02', number: 2 } },
  });
});

await test('a changed section is recorded with its number and anchor, while later repeats do not write', () => {
  const store = memoryStorage();
  const toc = fakeToc([{ href: '#step-01', current: true }, { href: '#step-02' }]);
  const { doc, listeners } = fakeDoc('3-star', toc);
  let clock = 100;
  Reflect.apply(mountPlace, undefined, [doc, { store, now: () => clock }]);
  assert.deepEqual(loadProgress(store).value.place, {
    stage: '3-star',
    at: 100,
    section: { anchor: 'step-01', number: 1 },
  });
  toc.setCurrent(1);
  clock = 900;
  for (const listener of listeners) listener();
  assert.deepEqual(loadProgress(store).value.place, {
    stage: '3-star',
    at: 900,
    section: { anchor: 'step-02', number: 2 },
  });
  for (const listener of listeners) listener();
  assert.equal(loadProgress(store).value.place?.at, 900);
});

await test('the self-check link is remembered by its lesson-check anchor', () => {
  const store = memoryStorage();
  const toc = fakeToc([{ href: '#step-01' }, { href: '#lesson-check', current: true }]);
  const { doc } = fakeDoc('1', toc);
  Reflect.apply(mountPlace, undefined, [doc, { store, now: () => 10 }]);
  assert.deepEqual(loadProgress(store).value.place, {
    stage: '1',
    at: 10,
    section: { anchor: 'lesson-check', number: 2 },
  });
});

await test('an invalid anchor is dropped and the lesson opens without a section', () => {
  const store = memoryStorage();
  const toc = fakeToc([{ href: '#Step 02', current: true }]);
  const { doc } = fakeDoc('1', toc);
  Reflect.apply(mountPlace, undefined, [doc, { store, now: () => 10 }]);
  const place = loadProgress(store).value.place;
  assert.deepEqual(place, { stage: '1', at: 10 });
});

await test('maps and the landing page write no place, and a newer stored version stays untouched', () => {
  const store = memoryStorage();
  for (const [stage, map] of [
    ['intent', true],
    ['1', true],
  ] as const) {
    const { doc } = fakeDoc(stage, null, map);
    Reflect.apply(mountPlace, undefined, [doc, { store, now: () => 10 }]);
  }
  assert.equal(store.getItem(PROGRESS_KEY), null);
  const newer = memoryStorage({ [PROGRESS_KEY]: '{"version":2,"marks":{}}' });
  const { doc } = fakeDoc('1');
  Reflect.apply(mountPlace, undefined, [doc, { store: newer, now: () => 10 }]);
  assert.equal(newer.getItem(PROGRESS_KEY), '{"version":2,"marks":{}}');
  assert.doesNotThrow(() => {
    Reflect.apply(mountPlace, undefined, [doc, { store: null, now: () => 10 }]);
  });
});
