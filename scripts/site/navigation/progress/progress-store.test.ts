import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  emptyProgress,
  type Progress,
  PROGRESS_KEY,
  type Reading,
  READING_KEY,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import { LEGACY_ORDER } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-legacy.ts';
import {
  loadProgress,
  loadReading,
  PROGRESS_EVENT,
  resetProgress,
  safeStorage,
  saveProgress,
  saveReading,
  setProgressMark,
  type StorageArea,
  subscribeProgress,
  writeProgressState,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-store.ts';
import {
  showStorageNotice,
  storageNotice,
  storageNoticeElement,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/storage-notice.ts';
import {
  corruptingStorage,
  memoryStorage,
  pageShowEvent,
  storageEvent,
} from './progress-test-support.ts';

const OLD_MARKS = 'sample-course:v1';
const firstCheck = LEGACY_ORDER['0']?.[0] ?? '';

const failing = (base: StorageArea, failRead: boolean, failWrite: boolean): StorageArea => ({
  get length() {
    if (failRead) throw new Error('SecurityError');
    return base.length;
  },
  key: (index) => {
    if (failRead) throw new Error('SecurityError');
    return base.key(index);
  },
  getItem: (key) => {
    if (failRead) throw new Error('SecurityError');
    return base.getItem(key);
  },
  setItem: (key, value) => {
    if (failWrite) throw new Error('QuotaExceeded');
    base.setItem(key, value);
  },
  removeItem: (key) => {
    if (failWrite) throw new Error('QuotaExceeded');
    base.removeItem(key);
  },
});

/** A store with room for everything except the value of one key. */
const fullForKey = (base: StorageArea, crowded: string): StorageArea => ({
  ...failing(base, false, false),
  length: base.length,
  setItem: (key, value) => {
    if (key === crowded) throw new Error('QuotaExceeded');
    base.setItem(key, value);
  },
});

await test('a joint write fails when only one of its two values has no room', () => {
  const progress: Progress = { version: 1, marks: { '0': [firstCheck] } };
  const reading: Reading = { version: 1, seconds: { '0': 15 } };
  for (const crowded of [PROGRESS_KEY, READING_KEY]) {
    const store = memoryStorage();
    const result = writeProgressState(fullForKey(store, crowded), progress, reading);
    assert.deepEqual(result, { ok: false, reason: 'full' }, crowded);
    assert.deepEqual(loadProgress(store).value, emptyProgress(), 'nothing is half saved');
  }
  assert.deepEqual(writeProgressState(memoryStorage(), progress, reading), { ok: true });
});

await test('storage keys carry the full course prefix and the new format version', () => {
  assert.equal(PROGRESS_KEY, 'ai-pdlc-learning:progress');
  assert.equal(READING_KEY, 'ai-pdlc-learning:reading-time');
  assert.ok(PROGRESS_KEY.startsWith('ai-pdlc-learning:'));
  assert.ok(READING_KEY.startsWith('ai-pdlc-learning:'));
  const store = memoryStorage();
  assert.equal(saveProgress(store, { version: 1, marks: { '0': [firstCheck] } }).ok, true);
  assert.deepEqual(JSON.parse(store.getItem(PROGRESS_KEY) ?? '{}'), {
    version: 1,
    marks: { '0': [firstCheck] },
  });
  assert.equal(saveReading(store, { version: 1, seconds: { '0': 15 } }).ok, true);
  assert.deepEqual(JSON.parse(store.getItem(READING_KEY) ?? '{}'), {
    version: 1,
    seconds: { '0': 15 },
  });
});

await test('memory storage supports length, key, removeItem and independent instances', () => {
  const first = memoryStorage({ a: '1', b: '2' });
  const second = memoryStorage();
  assert.equal(first.length, 2);
  assert.equal(first.key(0), 'a');
  assert.equal(first.key(1), 'b');
  assert.equal(first.key(2), null);
  first.removeItem('a');
  assert.equal(first.length, 1);
  assert.equal(first.getItem('a'), null);
  assert.equal(second.length, 0);
  first.setItem('c', '3');
  assert.equal(second.getItem('c'), null);
});

await test('broken storage reads as empty and never throws', () => {
  for (const raw of [
    '{',
    '[]',
    '{"version":1}',
    '{"version":1,"marks":{"0":["bad name!"]}}',
    '{"version":1,"marks":{"0":[1]}}',
  ]) {
    const store = memoryStorage({ [PROGRESS_KEY]: raw });
    const result = loadProgress(store);
    assert.equal(result.ok, true, raw);
    assert.deepEqual(result.value, emptyProgress(), raw);
  }
  const throwing = loadProgress(failing(memoryStorage(), true, false));
  assert.equal(throwing.ok, false);
  assert.equal(throwing.reason, 'blocked');
  assert.deepEqual(loadProgress(null).value, emptyProgress());
});

await test('broken reading storage reads as empty and never throws', () => {
  for (const raw of [
    '{',
    'null',
    '{"version":1,"seconds":{"0":-1}}',
    '{"version":1,"seconds":{"0":"15"}}',
    '{"version":1,"seconds":5}',
    '{"seconds":{"0":15}}',
  ]) {
    const result = loadReading(memoryStorage({ [READING_KEY]: raw }));
    assert.equal(result.ok, true, raw);
    assert.deepEqual(result.value, { version: 1, seconds: {} }, raw);
  }
  const blocked = loadReading(failing(memoryStorage(), true, false));
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'blocked');
});

await test('writes verify what was stored and report a blocked result rather than throwing', () => {
  const base = memoryStorage();
  const corrupting = corruptingStorage(base, PROGRESS_KEY, emptyProgress());
  const progress: Progress = { version: 1, marks: { '0': [firstCheck] } };
  const write = saveProgress(corrupting, progress);
  assert.equal(write.ok, false);
  assert.equal(write.reason, 'blocked');
  assert.deepEqual(write.value, progress);
  const quota = saveProgress(failing(memoryStorage(), false, true), progress);
  assert.equal(quota.ok, false);
  assert.equal(quota.reason, 'full');
  assert.deepEqual(quota.value, progress);
  assert.doesNotThrow(() => saveProgress(null, progress));

  const readingBase = memoryStorage();
  const corruptReading: StorageArea = {
    get length() {
      return readingBase.length;
    },
    key: (index) => readingBase.key(index),
    getItem: (key) => readingBase.getItem(key),
    setItem: (key, value) => {
      readingBase.setItem(
        key,
        key === READING_KEY ? JSON.stringify({ version: 1, seconds: {} }) : value,
      );
    },
    removeItem: (key) => {
      readingBase.removeItem(key);
    },
  };
  const reading: Reading = { version: 1, seconds: { '0': 30 } };
  const readingWrite = saveReading(corruptReading, reading);
  assert.equal(readingWrite.ok, false);
  if (!readingWrite.ok) assert.equal(readingWrite.reason, 'blocked');
  assert.deepEqual(readingWrite.value, reading);
  const failedReading = saveReading(failing(memoryStorage(), false, true), reading);
  assert.equal(failedReading.ok, false);
  if (!failedReading.ok) assert.equal(failedReading.reason, 'full');
});

await test('the newer storage version blocks resets and marks without touching stored values', () => {
  const newerProgress = '{"version":5,"marks":{"0":["a"]}}';
  const newerReading = '{"version":5,"seconds":{"0":9}}';
  const base = memoryStorage({
    [PROGRESS_KEY]: newerProgress,
    [READING_KEY]: newerReading,
    [OLD_MARKS]: JSON.stringify({ checked: { '0': [0] }, totals: { '0': 4 } }),
  });
  const store = base;
  const loaded = loadProgress(store);
  assert.equal(loaded.ok, false);
  assert.equal(loaded.reason, 'newer');
  assert.equal(loaded.value.marks['0'], undefined);
  const reset = resetProgress(store);
  assert.equal(reset.ok, false);
  assert.equal(reset.reason, 'newer');
  assert.equal(store.getItem(PROGRESS_KEY), newerProgress);
  assert.notEqual(store.getItem(OLD_MARKS), null);
  const reading = loadReading(store);
  assert.equal(reading.ok, false);
  assert.equal(reading.reason, 'newer');
  const marked = setProgressMark(store, '0', firstCheck, true);
  assert.equal(marked.ok, false);
  assert.equal(marked.reason, 'newer');
  assert.deepEqual(marked.value.marks, {});
  assert.equal(store.getItem(PROGRESS_KEY), newerProgress);
  assert.equal(store.getItem(READING_KEY), newerReading);
});

await test('a blocked store returns the updated value without throwing', () => {
  for (const store of [null, failing(memoryStorage(), true, true)]) {
    const result = setProgressMark(store, '0', firstCheck, true);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'blocked');
    assert.deepEqual(result.value.marks['0'], [firstCheck]);
  }
  const base = memoryStorage();
  let fail = false;
  const store: StorageArea = {
    get length() {
      return base.length;
    },
    key: (index) => base.key(index),
    getItem: (key) => base.getItem(key),
    setItem: (key, value) => {
      if (fail) throw new Error('QuotaExceeded');
      base.setItem(key, value);
    },
    removeItem: (key) => {
      base.removeItem(key);
    },
  };
  assert.deepEqual(setProgressMark(store, '0', firstCheck, true).value.marks['0'], [firstCheck]);
  fail = true;
  const failed = setProgressMark(store, '0', LEGACY_ORDER['0']?.[1] ?? '', true);
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, 'full');
  assert.deepEqual(failed.value.marks['0'], [firstCheck, LEGACY_ORDER['0']?.[1] ?? '']);
  assert.deepEqual(loadProgress(base).value.marks['0'], [firstCheck]);
});

await test('reset clears marks and place, removes our old progress key, and leaves reading time alone', () => {
  const store = memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: { '0': [firstCheck] },
      place: { stage: '0', at: 2 },
    }),
    [READING_KEY]: JSON.stringify({ version: 1, seconds: { '0': 120 } }),
    [OLD_MARKS]: JSON.stringify({ checked: { '0': [0] }, totals: { '0': 4 } }),
    'foreign-course:v1': JSON.stringify({ checked: { unknown: [0] }, totals: {} }),
  });
  const result = resetProgress(store);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, emptyProgress());
  assert.equal(store.getItem(PROGRESS_KEY), null);
  assert.equal(store.getItem(READING_KEY), JSON.stringify({ version: 1, seconds: { '0': 120 } }));
  assert.equal(store.getItem(OLD_MARKS), null);
  assert.notEqual(store.getItem('foreign-course:v1'), null);
  assert.equal(loadReading(store).value.seconds['0'], 120);
});

await test('the storage notice names blocked, full and newer storage, and only one notice element is shared', () => {
  const blocked = storageNotice('blocked');
  const full = storageNotice('full');
  const newer = storageNotice('newer');
  assert.ok(blocked && blocked.length > 15);
  assert.ok(full && full.length > 15);
  assert.ok(newer && newer.length > 15);
  assert.equal(new Set([blocked, full, newer]).size, 3);
  assert.equal(storageNotice(null), null);
  assert.match(blocked, /allow site data/iu);
  for (const text of [blocked, full]) assert.doesNotMatch(text, /to a file/u);
  assert.match(full, /no free space/u);
  assert.match(newer, /newer version of the course/u);

  const notice: { textContent: string | null; hidden?: boolean | string } = {
    textContent: null,
    hidden: true,
  };
  showStorageNotice(notice, 'marks', 'blocked');
  assert.equal(notice.hidden, false);
  assert.equal(notice.textContent, blocked);
  showStorageNotice(notice, 'reading', null);
  assert.equal(notice.hidden, false, 'the other consumer keeps its reason visible');
  showStorageNotice(notice, 'reading', 'full');
  assert.equal(notice.textContent, full);
  showStorageNotice(notice, 'marks', 'blocked');
  assert.equal(notice.textContent, full, 'a full store outranks a blocked reason');
  showStorageNotice(notice, 'reading', 'newer');
  assert.equal(notice.textContent, newer);
  showStorageNotice(notice, 'marks', null);
  assert.equal(notice.textContent, newer);
  showStorageNotice(notice, 'reading', null);
  assert.equal(notice.hidden, true);
  assert.equal(notice.textContent, null);

  let existing: { dataset: Record<string, string> } | null = null;
  let created = 0;
  const doc = {
    createElement: () => {
      created += 1;
      const dataset: Record<string, string> = {};
      return {
        className: '',
        hidden: false,
        dataset,
        textContent: null,
        setAttribute: () => undefined,
      };
    },
  };
  const section = {
    querySelector: (selector: string) => (selector === '[data-storage-notice]' ? existing : null),
  };
  const after = {
    after: (element: { dataset: Record<string, string> }) => {
      existing = element;
    },
  };
  assert.equal(
    Reflect.apply(storageNoticeElement, undefined, [doc, section, after]),
    Reflect.apply(storageNoticeElement, undefined, [doc, section, after]),
  );
  assert.equal(created, 1);
});

await test('the progress subscription tells a mark set here from a change made elsewhere', (t) => {
  const events = new EventTarget();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'addEventListener');
  Object.defineProperty(globalThis, 'addEventListener', {
    configurable: true,
    value: events.addEventListener.bind(events),
  });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'addEventListener', previous)
      : Reflect.deleteProperty(globalThis, 'addEventListener'),
  );
  const sources: string[] = [];
  subscribeProgress((source) => sources.push(source));
  events.dispatchEvent(storageEvent(READING_KEY));
  events.dispatchEvent(storageEvent('foreign-key'));
  events.dispatchEvent(pageShowEvent(false));
  assert.deepEqual(sources, [], 'foreign keys and an ordinary load change nothing');
  events.dispatchEvent(new Event(PROGRESS_EVENT));
  events.dispatchEvent(storageEvent(PROGRESS_KEY));
  events.dispatchEvent(storageEvent(null));
  events.dispatchEvent(pageShowEvent(true));
  assert.deepEqual(sources, ['here', 'elsewhere', 'elsewhere', 'elsewhere']);
});

await test('safeStorage returns null when localStorage access throws', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new Error('SecurityError');
    },
  });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'localStorage', previous)
      : Reflect.deleteProperty(globalThis, 'localStorage'),
  );
  assert.equal(safeStorage(), null);
});

await test('safeStorage returns null when the platform has no localStorage at all', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: undefined,
  });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'localStorage', previous)
      : Reflect.deleteProperty(globalThis, 'localStorage'),
  );
  assert.equal(safeStorage(), null, 'undefined is not a value of the declared Storage | null');
});

await test('setProgressMark sets the desired state and never mutates the previous progress object', () => {
  const store = memoryStorage();
  const first = setProgressMark(store, '0', firstCheck, true);
  const before = first.value;
  const again = setProgressMark(store, '0', firstCheck, true);
  assert.equal(again.ok, true);
  assert.deepEqual(again.value.marks['0'], [firstCheck]);
  const second = setProgressMark(store, '0', firstCheck, false);
  assert.equal(second.ok, true);
  assert.deepEqual(second.value.marks, {});
  assert.deepEqual(before.marks, { '0': [firstCheck] });
  const unknown = setProgressMark(store, 'unknown', firstCheck, true);
  assert.equal(unknown.ok, true);
  assert.deepEqual(unknown.value.marks, {});
});
