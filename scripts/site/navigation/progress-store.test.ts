import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PROGRESS_KEY,
  READING_KEY,
  emptyProgress,
  parseReading,
  type Progress,
  type Reading,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import { LEGACY_ORDER } from '../../../docs/pages/sdlc-development/route-strip/progress-legacy.ts';
import {
  createProgressSession,
  loadProgress,
  loadReading,
  memoryStorage,
  readProgressValue,
  readReadingValue,
  resetProgress,
  safeStorage,
  saveProgress,
  saveReading,
  storageNotice,
  toggleProgressMark,
  type StorageArea,
} from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';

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

await test('broken or newer progress storage reads as empty or newer and never throws', () => {
  for (const raw of [
    '{',
    '[]',
    '{"version":1}',
    '{"version":1,"marks":{"0":["bad name!"]}}',
    '{"version":1,"marks":{"0":[1]}}',
  ]) {
    const store = memoryStorage({ [PROGRESS_KEY]: raw });
    const result = readProgressValue(store);
    assert.equal(result.ok, true, raw);
    assert.deepEqual(result.value, emptyProgress(), raw);
  }
  const newer = memoryStorage({ [PROGRESS_KEY]: '{"version":7,"marks":{"0":["a"]}}' });
  const result = readProgressValue(newer);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'newer');
  assert.deepEqual(result.value, emptyProgress());
  const throwing = readProgressValue(failing(memoryStorage(), true, false));
  assert.equal(throwing.ok, false);
  assert.equal(throwing.reason, 'blocked');
  assert.deepEqual(readProgressValue(null).value, emptyProgress());
});

await test('broken or newer reading storage reads as empty or newer and never throws', () => {
  for (const raw of [
    '{',
    'null',
    '{"version":1,"seconds":{"0":-1}}',
    '{"version":1,"seconds":{"0":"15"}}',
    '{"seconds":{"0":15}}',
  ]) {
    const result = readReadingValue(memoryStorage({ [READING_KEY]: raw }));
    assert.equal(result.ok, true, raw);
    assert.deepEqual(result.value, { version: 1, seconds: {} }, raw);
  }
  const newer = readReadingValue(
    memoryStorage({ [READING_KEY]: '{"version":2,"seconds":{"0":5}}' }),
  );
  assert.equal(newer.ok, false);
  assert.equal(newer.reason, 'newer');
  assert.equal(parseReading('{"version":2,"seconds":{}}').kind, 'newer');
  const blocked = readReadingValue(failing(memoryStorage(), true, false));
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'blocked');
});

await test('writes verify what was stored and report a blocked result rather than throwing', () => {
  const base = memoryStorage();
  const corrupting: StorageArea = {
    get length() {
      return base.length;
    },
    key: (index) => base.key(index),
    getItem: (key) => base.getItem(key),
    setItem: (key, value) =>
      base.setItem(key, key === PROGRESS_KEY ? JSON.stringify({ version: 1, marks: {} }) : value),
    removeItem: (key) => base.removeItem(key),
  };
  const progress: Progress = { version: 1, marks: { '0': [firstCheck] } };
  const write = saveProgress(corrupting, progress);
  assert.equal(write.ok, false);
  assert.equal(write.reason, 'blocked');
  assert.deepEqual(write.value, progress);
  const quota = saveProgress(failing(memoryStorage(), false, true), progress);
  assert.equal(quota.ok, false);
  assert.equal(quota.reason, 'blocked');
  assert.deepEqual(quota.value, progress);
  assert.doesNotThrow(() => saveProgress(null, progress));

  const readingBase = memoryStorage();
  const corruptReading: StorageArea = {
    get length() {
      return readingBase.length;
    },
    key: (index) => readingBase.key(index),
    getItem: (key) => readingBase.getItem(key),
    setItem: (key, value) =>
      readingBase.setItem(
        key,
        key === READING_KEY ? JSON.stringify({ version: 1, seconds: {} }) : value,
      ),
    removeItem: (key) => readingBase.removeItem(key),
  };
  const reading: Reading = { version: 1, seconds: { '0': 30 } };
  const readingWrite = saveReading(corruptReading, reading);
  assert.equal(readingWrite.ok, false);
  if (!readingWrite.ok) assert.equal(readingWrite.reason, 'blocked');
  assert.deepEqual(readingWrite.value, reading);
  const failedReading = saveReading(failing(memoryStorage(), false, true), reading);
  assert.equal(failedReading.ok, false);
  if (!failedReading.ok) assert.equal(failedReading.reason, 'blocked');
});

await test('the newer storage version blocks resets and toggles without touching stored values', () => {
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
  const session = createProgressSession(store);
  const view = session.load();
  assert.equal(view.notice, 'newer');
  const toggled = session.toggle('0', firstCheck);
  assert.equal(toggled.notice, 'newer');
  assert.deepEqual(toggled.value.marks, {});
  assert.equal(store.getItem(PROGRESS_KEY), newerProgress);
  assert.equal(store.getItem(READING_KEY), newerReading);
});

await test('the progress session keeps marks in memory when storage is closed and shows the notice', () => {
  for (const store of [null, failing(memoryStorage(), true, true)]) {
    const session = createProgressSession(store);
    const initial = session.load();
    assert.equal(initial.notice, 'blocked');
    assert.deepEqual(initial.value, emptyProgress());
    const toggled = session.toggle('0', firstCheck);
    assert.equal(toggled.notice, 'blocked');
    assert.deepEqual(toggled.value.marks['0'], [firstCheck]);
    assert.deepEqual(session.load().value.marks['0'], [firstCheck]);
    assert.equal(session.reset().notice, 'blocked');
    assert.deepEqual(session.load().value, emptyProgress());
  }
});

await test('the progress session switches to memory when a write fails and keeps working marks there', () => {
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
    removeItem: (key) => base.removeItem(key),
  };
  const session = createProgressSession(store);
  assert.equal(session.toggle('0', firstCheck).notice, null);
  fail = true;
  const failed = session.toggle('0', LEGACY_ORDER['0']?.[1] ?? '');
  assert.equal(failed.notice, 'blocked');
  assert.deepEqual(failed.value.marks['0'], [firstCheck, LEGACY_ORDER['0']?.[1] ?? '']);
  const again = session.toggle('0', LEGACY_ORDER['0']?.[2] ?? '');
  assert.equal(again.notice, 'blocked');
  assert.deepEqual(again.value.marks['0'], [
    firstCheck,
    LEGACY_ORDER['0']?.[1] ?? '',
    LEGACY_ORDER['0']?.[2] ?? '',
  ]);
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

await test('the storage notice names blocked storage and a newer version, and nothing for success', () => {
  const blocked = storageNotice('blocked');
  const newer = storageNotice('newer');
  assert.ok(blocked && blocked.length > 15);
  assert.ok(newer && newer.length > 15);
  assert.notEqual(blocked, newer);
  assert.equal(storageNotice(null), null);
  assert.match(newer, /newer version of the course/u);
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

await test('toggleProgressMark removes a mark and never mutates the previous progress object', () => {
  const store = memoryStorage();
  const first = toggleProgressMark(store, '0', firstCheck);
  const before = first.value;
  const second = toggleProgressMark(store, '0', firstCheck);
  assert.equal(second.ok, true);
  assert.deepEqual(second.value.marks, {});
  assert.deepEqual(before.marks, { '0': [firstCheck] });
  const unknown = toggleProgressMark(store, 'unknown', firstCheck);
  assert.equal(unknown.ok, true);
  assert.deepEqual(unknown.value.marks, {});
});
