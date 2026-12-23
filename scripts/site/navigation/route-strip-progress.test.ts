import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import {
  addReadingSeconds,
  doneStages,
  hasMarks,
  LESSON_CHECKS,
  mergeProgress,
  mergeReading,
  parseProgress,
  parseReading,
  type Place,
  type Progress,
  PROGRESS_KEY,
  READING_KEY,
  setMark,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import {
  loadProgress,
  loadReading,
  resetProgress,
  saveProgress,
  setProgressMark,
  type StorageArea,
} from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';
import { trackReading } from '../../../docs/pages/sdlc-development/route-strip/reading-time.ts';
import {
  bindReset,
  enhanceSelfCheck,
} from '../../../docs/pages/sdlc-development/route-strip/selfcheck.ts';
import { memoryStorage, pageShowEvent, storageEvent } from './progress-test-support.ts';

const checks0 = LESSON_CHECKS['0'] ?? [];
const checks1 = LESSON_CHECKS['1'] ?? [];

const parsedProgress = (raw: string | null): Progress => {
  const parsed = parseProgress(raw);
  if (parsed.kind !== 'value') throw new Error('expected a current progress value');
  return parsed.value;
};

await test('progress is stored by check name under the prefixed versioned key', () => {
  const store = memoryStorage();
  const result = setProgressMark(store, '0', checks0[0] ?? '', true);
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
  assert.ok(!doneStages(progress, { '0': [...checks0, 'added-check'] }).has('0'));
  const withOnlyRemoved: Progress = {
    version: 1,
    marks: { '0': ['removed-check-name'] },
  };
  assert.equal(doneStages(withOnlyRemoved).has('0'), false);
  assert.equal(doneStages({ version: 1, marks: { '0': checks0.slice(0, -1) } }).has('0'), false);
});

await test('setMark sets each name to the desired state without mutating the old value or touching other lessons', () => {
  const start: Progress = { version: 1, marks: { '1': [...checks1] } };
  const added = setMark(start, '0', checks0[0] ?? '', true);
  assert.deepEqual(added.marks['0'], [checks0[0]]);
  assert.deepEqual(added.marks['1'], checks1);
  assert.deepEqual(start.marks, { '1': [...checks1] });
  const again = setMark(added, '0', checks0[0] ?? '', true);
  assert.deepEqual(again.marks['0'], [checks0[0]]);
  const removed = setMark(added, '0', checks0[0] ?? '', false);
  assert.equal(removed.marks['0'], undefined);
  const unknown = setMark(added, 'unknown-lesson', 'x', true);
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
  const toggled = setMark(progress, '0', checks0[1] ?? 'y', true);
  assert.deepEqual(toggled.place, place);
  const later = mergeProgress(progress, { version: 1, marks: {}, place: { stage: '1', at: 900 } });
  assert.deepEqual(later.place, { stage: '1', at: 900 });
  const invalid = JSON.stringify({
    version: 1,
    marks: { '0': [checks0[0] ?? 'x'] },
    place: { stage: '0', at: 1, section: { anchor: 'Bad!', number: 1 } },
  });
  assert.deepEqual(parsedProgress(invalid), {
    version: 1,
    marks: { '0': [checks0[0] ?? 'x'] },
  });
  const renamed = JSON.stringify({
    version: 1,
    marks: { '0': [checks0[0] ?? 'x'], '1': [checks1[0] ?? 'y'] },
    place: { stage: 'renamed-lesson', at: 1 },
  });
  assert.deepEqual(parsedProgress(renamed), {
    version: 1,
    marks: { '0': [checks0[0] ?? 'x'], '1': [checks1[0] ?? 'y'] },
    place: { stage: 'renamed-lesson', at: 1 },
  });
});

await test('one bad marks element or place is dropped while the other stored marks stay', () => {
  const raw = JSON.stringify({
    version: 1,
    marks: {
      '0': [checks0[0] ?? 'x', 7, 'bad name!', checks0[1] ?? 'y'],
      '1': 'x',
      '2': [checks1[0] ?? 'z'],
    },
    place: { stage: '__proto__', at: 1 },
  });
  assert.deepEqual(parsedProgress(raw), {
    version: 1,
    marks: {
      '0': [checks0[0] ?? 'x', checks0[1] ?? 'y'],
      '2': [checks1[0] ?? 'z'],
    },
  });
  const store = memoryStorage({ [PROGRESS_KEY]: raw });
  const result = setProgressMark(store, '2', checks1[1] ?? 'w', true);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.marks['0'], [checks0[0] ?? 'x', checks0[1] ?? 'y']);
  assert.deepEqual(result.value.marks['1'], undefined);
  assert.deepEqual(result.value.marks['2'], [checks1[0] ?? 'z', checks1[1] ?? 'w']);
});

await test('an unseen lesson with a valid name and shape survives writes and is not counted', () => {
  const store = memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: { 'lesson-added-later': ['any-check'], '0': [checks0[0] ?? 'x'] },
    }),
  });
  const result = setProgressMark(store, '0', checks0[1] ?? 'y', true);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.marks['lesson-added-later'], ['any-check']);
  assert.equal(doneStages(result.value).has('lesson-added-later'), false);
  const stored = parseProgress(store.getItem(PROGRESS_KEY));
  assert.equal(stored.kind, 'value');
  if (stored.kind === 'value')
    assert.deepEqual(stored.value.marks['lesson-added-later'], ['any-check']);
});

await test('broken, foreign or unreadable new storage reads as empty; the first write replaces it', () => {
  for (const raw of [
    '{',
    '[]',
    '{"version":1,"marks":5}',
    '{"version":1,"marks":5,"place":{"stage":"0","at":1}}',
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
  const toggled = setProgressMark(throwing, '0', checks0[0] ?? 'x', true);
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

interface FakeElement {
  className: string;
  hidden: boolean;
  type: string;
  textContent: string;
  dataset: Record<string, string>;
  classList: { add: () => void; remove: () => void; toggle: () => void };
  setAttribute: (name: string, value: unknown) => void;
  getAttribute: (name: string) => string | null;
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  prepend: () => void;
  after: () => void;
  querySelector: () => null;
  click: () => void;
  cloneNode: () => { textContent: string; querySelectorAll: () => never[] };
}

const makeFakeElement = (
  attributes: WeakMap<object, Map<string, string>>,
  fakeElements: WeakSet<object>,
): FakeElement => {
  const attrs = new Map<string, string>();
  const clicks: ((event: Event) => void)[] = [];
  const element: FakeElement = {
    className: '',
    hidden: false,
    type: '',
    textContent: '',
    dataset: {},
    classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined },
    setAttribute: (name: string, value: unknown) => attrs.set(name, String(value)),
    getAttribute: (name: string) => attrs.get(name) ?? null,
    addEventListener: (type, listener) => {
      if (type === 'click') clicks.push(listener);
    },
    prepend: () => undefined,
    after: () => undefined,
    querySelector: () => null,
    click: () => {
      for (const listener of clicks) listener(new Event('click'));
    },
    cloneNode: () => {
      const copy = {
        textContent: element.textContent,
        querySelectorAll: () => [] as never[],
      };
      fakeElements.add(copy);
      return copy;
    },
  };
  fakeElements.add(element);
  attributes.set(element, attrs);
  return element;
};

const selfCheckFixture = (t: TestContext, store: StorageArea | null, stage = '0') => {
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
  replace('dispatchEvent', { value: events.dispatchEvent.bind(events) });
  const attributes = new WeakMap<object, Map<string, string>>();
  const fakeElements = new WeakSet<object>();
  const ElementStub = {
    [Symbol.hasInstance]: (value: unknown): boolean =>
      typeof value === 'object' && value !== null && fakeElements.has(value),
  };
  replace('Element', { value: ElementStub });
  const makeElement = (): FakeElement => makeFakeElement(attributes, fakeElements);
  const buttons: FakeElement[] = [];
  const paragraphs: FakeElement[] = [];
  const finales: string[] = [];
  const items = (LESSON_CHECKS[stage] ?? []).map((name, index) => {
    const item = makeElement();
    item.dataset.check = name;
    item.textContent = `item ${index + 1}`;
    return item;
  });
  const ul = makeElement();
  const section = {
    classList: { add: () => undefined, remove: () => undefined },
    offsetWidth: 0,
    getBoundingClientRect: () => ({ width: 0 }),
    querySelectorAll: (selector: string) => (selector === 'ul.check > li' ? items : []),
    querySelector: (selector: string) =>
      selector === 'ul.check'
        ? ul
        : selector === '[data-storage-notice]'
          ? (paragraphs.find((item) => 'storageNotice' in item.dataset) ?? null)
          : null,
    insertAdjacentHTML: (_place: string, html: string) => finales.push(html),
    insertBefore: () => undefined,
  };
  const reset = makeElement();
  const doc = {
    visibilityState: 'visible',
    body: { dataset: {} },
    defaultView: events,
    addEventListener: () => undefined,
    getSelection: () => null,
    querySelector: () => null,
    querySelectorAll: () => [reset],
    getElementById: (id: string) =>
      id === 'lesson-check'
        ? { closest: (selector: string) => (selector === 'section' ? section : null) }
        : null,
    createElement: (tag: string) => {
      const element = makeElement();
      if (tag === 'button') buttons.push(element);
      if (tag === 'p') paragraphs.push(element);
      return element;
    },
  };
  Reflect.apply(enhanceSelfCheck, undefined, [doc, stage]);
  const aria = (button: FakeElement): string | null =>
    attributes.get(button)?.get('aria-checked') ?? null;
  return { doc, events, buttons, paragraphs, finales, reset, aria };
};

await test('a storage event with another key is ignored while our key, clear and pageshow refresh the self-check', (t) => {
  const store = memoryStorage();
  const f = selfCheckFixture(t, store);
  assert.equal(f.aria(f.buttons[0]!), 'false');
  assert.equal(f.aria(f.buttons[1]!), 'false');
  assert.equal(setProgressMark(store, '0', checks0[0] ?? '', true).ok, true);
  f.events.dispatchEvent(storageEvent(READING_KEY));
  f.events.dispatchEvent(storageEvent('foreign-key'));
  assert.equal(f.aria(f.buttons[0]!), 'false');
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.aria(f.buttons[0]!), 'true');
  assert.equal(f.aria(f.buttons[1]!), 'false');
  assert.equal(setProgressMark(store, '0', checks0[1] ?? '', true).ok, true);
  f.events.dispatchEvent(storageEvent(null));
  assert.equal(f.aria(f.buttons[0]!), 'true');
  assert.equal(f.aria(f.buttons[1]!), 'true');
  assert.equal(setProgressMark(store, '0', checks0[0] ?? '', false).ok, true);
  f.events.dispatchEvent(pageShowEvent(true));
  assert.equal(f.aria(f.buttons[0]!), 'false');
  assert.equal(f.aria(f.buttons[1]!), 'true');
});

await test('a click on a stale self-check sets the state the reader sees instead of undoing another tab mark', (t) => {
  const store = memoryStorage();
  const f = selfCheckFixture(t, store);
  assert.equal(f.aria(f.buttons[0]!), 'false');
  assert.equal(setProgressMark(store, '0', checks0[0] ?? '', true).ok, true);
  // No storage event reached this tab: the screen still shows the box unchecked.
  f.buttons[0]!.click();
  assert.equal(f.aria(f.buttons[0]!), 'true');
  assert.deepEqual(loadProgress(store).value.marks['0'], [checks0[0]]);
});

await test('a closed storage keeps self-check marks in memory under one blocked notice', (t) => {
  const f = selfCheckFixture(t, null);
  const notices = f.paragraphs.filter((item) =>
    (item.textContent ?? '').includes('Saving is unavailable'),
  );
  assert.equal(notices.length, 1);
  assert.equal(notices[0]?.hidden, false);
  f.buttons[0]!.click();
  assert.equal(f.aria(f.buttons[0]!), 'true');
  f.buttons[0]!.click();
  assert.equal(f.aria(f.buttons[0]!), 'false');
});

await test('self-check and reading time share one notice when the storage is closed', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const f = selfCheckFixture(t, null);
  Reflect.apply(trackReading, undefined, [f.doc, '0']);
  const notices = f.paragraphs.filter((item) =>
    (item.textContent ?? '').includes('Saving is unavailable'),
  );
  assert.equal(notices.length, 1);
  assert.equal(notices[0]?.hidden, false);
});

await test('the finale celebrates only a mark set on this page', (t) => {
  const store = memoryStorage();
  const f = selfCheckFixture(t, store, 'observation');
  const celebrates = (): boolean => (f.finales.at(-1) ?? '').includes('is-celebrating');
  for (const button of f.buttons) button.click();
  assert.equal(celebrates(), true);
  const drawn = f.finales.length;
  f.events.dispatchEvent(pageShowEvent(false));
  assert.equal(f.finales.length, drawn, 'an ordinary load does not draw the finale again');
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.finales.length, drawn + 1, 'another tab refreshes the finale');
  assert.equal(celebrates(), false);
});

await test('the reset button follows marks made in another tab', (t) => {
  const store = memoryStorage();
  const f = selfCheckFixture(t, store);
  Reflect.apply(bindReset, undefined, [f.doc]);
  assert.equal(f.reset.hidden, true);
  assert.equal(setProgressMark(store, '0', checks0[0] ?? '', true).ok, true);
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.reset.hidden, false);
});
