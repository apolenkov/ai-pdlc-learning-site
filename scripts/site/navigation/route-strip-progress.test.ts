import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
  READING_KEY,
  addReadingSeconds,
  doneStages,
  hasMarks,
  mergeProgress,
  mergeReading,
  parseProgress,
  parseReading,
  toggleMark,
  type Place,
  type Progress,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import {
  loadProgress,
  loadReading,
  memoryStorage,
  resetProgress,
  saveProgress,
  toggleProgressMark,
} from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';
import { enhanceSelfCheck } from '../../../docs/pages/sdlc-development/route-strip/selfcheck.ts';

const checks0 = LESSON_CHECKS['0'] ?? [];
const checks1 = LESSON_CHECKS['1'] ?? [];

const parsedProgress = (raw: string | null): Progress => {
  const parsed = parseProgress(raw);
  if (parsed.kind !== 'value') throw new Error('expected a current progress value');
  return parsed.value;
};

await test('progress is stored by check name under the prefixed versioned key', () => {
  const store = memoryStorage();
  assert.equal(PROGRESS_KEY, 'ai-pdlc-learning:progress');
  assert.equal(READING_KEY, 'ai-pdlc-learning:reading-time');
  const result = toggleProgressMark(store, '0', checks0[0] ?? '');
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(store.getItem(PROGRESS_KEY) ?? '{}'), {
    version: 1,
    marks: { '0': [checks0[0]] },
  });
  assert.deepEqual(loadProgress(store).value.marks, { '0': [checks0[0]] });
});

await test('a lesson is done only when every current check name is marked', () => {
  const complete: Progress = {
    version: 1,
    marks: { '0': [...checks0], '1': checks1.slice(0, 2) },
  };
  const done = doneStages(complete);
  assert.ok(done.has('0'));
  assert.ok(!done.has('1'));
  for (const lesson of ['0', '1', '3-star', 'metarepo', 'i4']) {
    assert.ok(LESSON_CHECKS[lesson]?.length, lesson);
  }
  assert.equal(doneStages({ version: 1, marks: {} }).size, 0);
});

await test('a new current check leaves the lesson unpassed, while a removed stored name does not count', () => {
  const progress: Progress = {
    version: 1,
    marks: { '0': [...checks0, 'removed-check-name'] },
  };
  assert.ok(doneStages(progress).has('0'));
  assert.ok(doneStages(progress, { '0': [...checks0, 'added-check'] }).has('0') === false);
  const withOnlyRemoved: Progress = {
    version: 1,
    marks: { '0': ['removed-check-name'] },
  };
  assert.equal(doneStages(withOnlyRemoved).has('0'), false);
  assert.equal(doneStages({ version: 1, marks: { '0': checks0.slice(0, -1) } }).has('0'), false);
});

await test('toggleMark adds and removes one name without mutating the old value or touching other lessons', () => {
  const start: Progress = { version: 1, marks: { '1': [...checks1] } };
  const added = toggleMark(start, '0', checks0[0] ?? '');
  assert.deepEqual(added.marks['0'], [checks0[0]]);
  assert.deepEqual(added.marks['1'], checks1);
  assert.deepEqual(start.marks, { '1': [...checks1] });
  const removed = toggleMark(added, '0', checks0[0] ?? '');
  assert.equal(removed.marks['0'], undefined);
  const unknown = toggleMark(added, 'unknown-lesson', 'x');
  assert.deepEqual(unknown, added);
});

await test('hasMarks is true only while at least one check is marked', () => {
  assert.equal(hasMarks({ version: 1, marks: {} }), false);
  assert.equal(hasMarks({ version: 1, marks: { '0': [] } }), false);
  assert.equal(hasMarks({ version: 1, marks: { '0': [checks0[0] ?? 'x'] } }), true);
});

await test('place survives progress merges and is kept when marks are added', () => {
  const place: Place = {
    stage: '3-star',
    section: { anchor: 'step-04', number: 4 },
    at: 500,
  };
  const progress: Progress = { version: 1, marks: { '0': [checks0[0] ?? 'x'] }, place };
  const merged = mergeProgress(progress, { version: 1, marks: { '1': [checks1[0] ?? 'x'] } });
  assert.deepEqual(merged.place, {
    stage: '3-star',
    section: { anchor: 'step-04', number: 4 },
    at: 500,
  });
  const toggled = toggleMark(progress, '0', checks0[1] ?? 'y');
  assert.deepEqual(toggled.place, place);
  const later = mergeProgress(progress, { version: 1, marks: {}, place: { stage: '1', at: 900 } });
  assert.deepEqual(later.place, { stage: '1', at: 900 });
  const invalid = JSON.stringify({
    version: 1,
    marks: {},
    place: { stage: '0', at: 1, section: { anchor: 'Bad!', number: 1 } },
  });
  assert.deepEqual(parsedProgress(invalid), { version: 1, marks: {} });
});

await test('broken, foreign or unreadable new storage reads as empty; the first write replaces it', () => {
  for (const raw of [
    '{',
    '[]',
    '{"version":1,"marks":5}',
    '{"version":1,"marks":{"0":"x"}}',
    'null',
  ]) {
    const store = memoryStorage({ [PROGRESS_KEY]: raw });
    assert.deepEqual(parsedProgress(raw), { version: 1, marks: {} }, raw);
    const loaded = loadProgress(store);
    assert.equal(loaded.ok, true, raw);
    assert.deepEqual(loaded.value, { version: 1, marks: {} }, raw);
  }
  const store = memoryStorage({ [PROGRESS_KEY]: '{' });
  const written = saveProgress(store, { version: 1, marks: { '0': [checks0[0] ?? 'x'] } });
  assert.equal(written.ok, true);
  assert.equal(parsedProgress(store.getItem(PROGRESS_KEY)).marks['0']?.[0], checks0[0]);
});

await test('the version newer than known is not read or overwritten', () => {
  const newer = JSON.stringify({ version: 2, marks: { '0': [checks0[0] ?? 'x'] } });
  const store = memoryStorage({ [PROGRESS_KEY]: newer });
  const loaded = loadProgress(store);
  assert.equal(loaded.ok, false);
  assert.equal(loaded.reason, 'newer');
  assert.equal(store.getItem(PROGRESS_KEY), newer);
  const saved = toggleProgressMark(store, '1', checks1[0] ?? 'x');
  assert.equal(saved.ok, false);
  assert.equal(saved.reason, 'newer');
  assert.equal(store.getItem(PROGRESS_KEY), newer);
});

await test('a throwing store returns blocked values and never throws; marks stay in the returned value', () => {
  const throwing = {
    length: 0,
    key: () => null,
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };
  const loaded = loadProgress(throwing);
  assert.equal(loaded.ok, false);
  assert.equal(loaded.reason, 'blocked');
  assert.deepEqual(loaded.value, { version: 1, marks: {} });
  const toggled = toggleProgressMark(throwing, '0', checks0[0] ?? 'x');
  assert.equal(toggled.ok, false);
  assert.equal(toggled.reason, 'blocked');
  assert.deepEqual(toggled.value.marks['0'], [checks0[0] ?? 'x']);
  assert.doesNotThrow(() => resetProgress(throwing));
  assert.deepEqual(loadProgress(null).value, { version: 1, marks: {} });
});

await test('reading time is stored separately, merged by maximum and survives a broken new key', () => {
  const store = memoryStorage();
  assert.equal(saveProgress(store, { version: 1, marks: { '0': [checks0[0] ?? 'x'] } }).ok, true);
  const before = store.getItem(PROGRESS_KEY);
  const merged = mergeReading(
    { version: 1, seconds: { '0': 10, '1': 5 } },
    { version: 1, seconds: { '0': 4, '1': 20 } },
  );
  assert.deepEqual(merged, { version: 1, seconds: { '0': 10, '1': 20 } });
  assert.deepEqual(addReadingSeconds({ '0': 10 }, '0', 5), { '0': 15 });
  assert.deepEqual(addReadingSeconds({ '0': 10 }, '0', 0), { '0': 10 });
  assert.equal(store.getItem(PROGRESS_KEY), before);
  const parsedReading = parseReading(store.getItem(READING_KEY));
  assert.equal(parsedReading.kind, 'value');
  if (parsedReading.kind === 'value')
    assert.deepEqual(parsedReading.value, { version: 1, seconds: {} });
  assert.equal(parseReading('{"version":2,"seconds":{}}').kind, 'newer');
  assert.deepEqual(loadReading(memoryStorage({ [READING_KEY]: '{' })).value, {
    version: 1,
    seconds: {},
  });
});

await test('reset removes marks and place while keeping reading time', () => {
  const store = memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: { '0': [checks0[0] ?? 'x'] },
      place: { stage: '0', at: 10 },
    }),
    [READING_KEY]: JSON.stringify({ version: 1, seconds: { '0': 40 } }),
  });
  const reset = resetProgress(store);
  assert.equal(reset.ok, true);
  assert.deepEqual(reset.value, { version: 1, marks: {} });
  assert.equal(store.getItem(PROGRESS_KEY), null);
  assert.deepEqual(loadReading(store).value.seconds, { '0': 40 });
});

await test('a storage event redraws another tab self-check boxes from fresh storage', (t) => {
  const store = memoryStorage();
  const events = new EventTarget();
  const replace = (name: string, descriptor: PropertyDescriptor): void => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, ...descriptor });
    t.after(() =>
      previous
        ? Object.defineProperty(globalThis, name, previous)
        : Reflect.deleteProperty(globalThis, name),
    );
  };
  replace('localStorage', { value: store });
  replace('addEventListener', { value: events.addEventListener.bind(events) });
  const attributes = new WeakMap<object, Map<string, string>>();
  type FakeElement = {
    className: string;
    hidden: boolean;
    type: string;
    textContent: string;
    dataset: Record<string, string>;
    classList: { add: () => void; remove: () => void; toggle: () => void };
    setAttribute: (name: string, value: unknown) => void;
    getAttribute: (name: string) => string | null;
    addEventListener: () => void;
    prepend: () => void;
    after: () => void;
    querySelector: () => null;
  };
  const makeElement = (): FakeElement => {
    const attrs = new Map<string, string>();
    const element: FakeElement = {
      className: '',
      hidden: false,
      type: '',
      textContent: '',
      dataset: {},
      classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined },
      setAttribute: (name: string, value: unknown) => attrs.set(name, String(value)),
      getAttribute: (name: string) => attrs.get(name) ?? null,
      addEventListener: () => undefined,
      prepend: () => undefined,
      after: () => undefined,
      querySelector: () => null,
    };
    attributes.set(element, attrs);
    return element;
  };
  const buttons: FakeElement[] = [];
  const items = [0, 1].map((index) => {
    const item = makeElement();
    item.dataset['check'] = checks0[index] ?? '';
    item.textContent = `item ${index + 1}`;
    return item;
  });
  const ul = makeElement();
  const section = {
    classList: { add: () => undefined, remove: () => undefined },
    offsetWidth: 0,
    querySelectorAll: (selector: string) => (selector === 'ul.check > li' ? items : []),
    querySelector: (selector: string) => (selector === 'ul.check' ? ul : null),
  };
  const doc = {
    getElementById: (id: string) =>
      id === 'lesson-check'
        ? { closest: (selector: string) => (selector === 'section' ? section : null) }
        : null,
    createElement: (tag: string) => {
      const element = makeElement();
      if (tag === 'button') buttons.push(element);
      return element;
    },
  };
  Reflect.apply(enhanceSelfCheck, undefined, [doc, '0']);
  assert.equal(buttons.length, 2);
  const aria = (button: FakeElement): string | null =>
    attributes.get(button)?.get('aria-checked') ?? null;
  assert.equal(aria(buttons[0]!), 'false');
  assert.equal(aria(buttons[1]!), 'false');
  assert.equal(toggleProgressMark(store, '0', checks0[0] ?? '').ok, true);
  events.dispatchEvent(new Event('storage'));
  assert.equal(aria(buttons[0]!), 'true');
  assert.equal(aria(buttons[1]!), 'false');
  assert.equal(toggleProgressMark(store, '0', checks0[1] ?? '').ok, true);
  events.dispatchEvent(new Event('storage'));
  assert.equal(aria(buttons[0]!), 'true');
  assert.equal(aria(buttons[1]!), 'true');
});
