import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { mountMapMarks } from '../../../../docs/pages/sdlc-development/route-strip/progress/map-marks.ts';
import { PROGRESS_KEY } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import { PROGRESS_EVENT } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-store.ts';
import { memoryStorage, useWindowEvents } from './progress-test-support.ts';

type Row = Readonly<{ id: string; extra: boolean; marks: Set<string> }>;

const row = (id: string, extra = false): Row => ({ id, extra, marks: new Set() });

/** Mounts the marks on the parts of the page they touch: rows with a route id, their link and the “stopped here” line. */
const mountOn = (rows: readonly Row[]): void => {
  const elements = rows.map(({ id, extra, marks }) => ({
    dataset: { routeId: id },
    toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name)),
    querySelector: (selector: string) => (selector === '.course-map__here' && !extra ? {} : null),
  }));
  const doc = {
    querySelector: () => elements[0] ?? null,
    querySelectorAll: () => elements,
  };
  Reflect.apply(mountMapMarks, undefined, [doc]);
};

const useProgress = (t: TestContext, place?: string) => {
  const store = memoryStorage();
  const save = (stage: string): void => {
    store.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, marks: {}, place: { stage, at: 1 } }));
  };
  if (place !== undefined) save(place);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'localStorage', previous)
      : Reflect.deleteProperty(globalThis, 'localStorage'),
  );
  return { save, events: useWindowEvents(t) };
};

const stoppedAt = (rows: readonly Row[]): number[] =>
  rows.flatMap(({ marks }, index) => (marks.has('data-here') ? [index] : []));

await test('the map marks only the lesson opened last and follows a change of progress', (t) => {
  const { save, events } = useProgress(t, 'sdd');
  // The additional guide shares the id of its lesson and has no line of its own.
  const rows = [row('0'), row('sdd'), row('sdd', true), row('1')];
  mountOn(rows);
  assert.deepEqual(stoppedAt(rows), [1]);
  save('1');
  events.dispatchEvent(new Event(PROGRESS_EVENT));
  assert.deepEqual(stoppedAt(rows), [3]);
});

await test('without a saved place no lesson is marked', (t) => {
  useProgress(t);
  const rows = [row('0'), row('1')];
  mountOn(rows);
  assert.deepEqual(stoppedAt(rows), []);
});
