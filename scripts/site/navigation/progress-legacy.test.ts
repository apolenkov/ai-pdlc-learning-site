import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
  READING_KEY,
  emptyProgress,
  doneStages,
  mergeProgress,
  mergeReading,
  parseProgress,
  toggleMark,
  type Progress,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import {
  LEGACY_ORDER,
  convertLegacyProgress,
  isLegacyProgressKey,
  isLegacyReadingKey,
  parseLegacyProgress,
  parseLegacyReading,
} from '../../../docs/pages/sdlc-development/route-strip/progress-legacy.ts';
import {
  loadProgress,
  loadReading,
  memoryStorage,
  saveProgress,
  toggleProgressMark,
  type StorageArea,
} from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';

const OLD_MARKS = 'sample-course:v1';
const OLD_TIME = 'sample-course-time:v1';

const legacyMarks = (checked: Record<string, unknown>, totals: Record<string, unknown>) =>
  JSON.stringify({ checked, totals });
const newMarks = (marks: Record<string, string[]>) => JSON.stringify({ version: 1, marks });
const oldNames = (lesson: string): readonly string[] => LEGACY_ORDER[lesson] ?? [];

const withStore = (
  initial: Record<string, string> = {},
  fail: 'none' | 'write' | 'read' | 'alter-write' = 'none',
) => {
  const base = memoryStorage(initial);
  if (fail === 'none') return { store: base, base };
  const store: StorageArea = {
    get length() {
      if (fail === 'read') throw new Error('SecurityError');
      return base.length;
    },
    key: (index) => {
      if (fail === 'read') throw new Error('SecurityError');
      return base.key(index);
    },
    getItem: (key) => {
      if (fail === 'read') throw new Error('SecurityError');
      return base.getItem(key);
    },
    setItem: (key, value) => {
      if (fail === 'write' || fail === 'alter-write') throw new Error('QuotaExceeded');
      base.setItem(key, value);
    },
    removeItem: (key) => {
      if (fail === 'write') throw new Error('QuotaExceeded');
      base.removeItem(key);
    },
  };
  return { store, base };
};

await test('legacy keys are matched by shape, not by the old product name', () => {
  assert.equal(isLegacyProgressKey('sample-course:v1'), true);
  assert.equal(isLegacyProgressKey('sample-course-time:v1'), false);
  assert.equal(isLegacyProgressKey('sample2-course:v1'), false);
  assert.equal(isLegacyProgressKey('sample-course:v2'), false);
  assert.equal(isLegacyReadingKey('sample-course-time:v1'), true);
  assert.equal(isLegacyReadingKey('sample-course:v1'), false);
  assert.equal(isLegacyReadingKey('sample2-course-time:v1'), false);
  assert.equal(isLegacyReadingKey('sample-course-time:v2'), false);
});

await test('a legacy progress key is converted by the frozen table and ignores bad entries', () => {
  const legacy = parseLegacyProgress(
    legacyMarks({ '0': [0, 0, 99, -1, 'x', 1], '1': [2, 4] }, { '0': 4, '1': 5 }),
  );
  assert.ok(legacy);
  assert.deepEqual(convertLegacyProgress(legacy), {
    '0': [oldNames('0')[0], oldNames('0')[1]],
    '1': [oldNames('1')[2], oldNames('1')[4]],
  });
});

await test('a legacy progress key with an unknown lesson or wrong shape is not ours', () => {
  assert.equal(parseLegacyProgress(legacyMarks({ unknown: [0] }, {})), null);
  assert.equal(parseLegacyProgress(legacyMarks({ '0': [0] }, { unknown: 1 })), null);
  assert.equal(parseLegacyProgress('{"checked":{"0":[0]}}'), null);
  assert.equal(parseLegacyProgress(legacyMarks({ '0': 'not-array' }, {})), null);
  assert.equal(parseLegacyProgress(legacyMarks({}, {})), null);
  assert.equal(parseLegacyProgress('{'), null);
});

await test('legacy reading accepts only known lessons with non-negative finite seconds', () => {
  assert.deepEqual(parseLegacyReading('{"0":60,"1":120}'), { '0': 60, '1': 120 });
  assert.equal(parseLegacyReading('{"unknown":60}'), null);
  assert.equal(parseLegacyReading('{"0":-1}'), null);
  assert.equal(parseLegacyReading('{"0":"60"}'), null);
  assert.equal(parseLegacyReading('{}'), null);
  assert.equal(parseLegacyReading('{'), null);
});

await test('legacy numbers migrate old marks, keep the new place and remove the old key only after verification', () => {
  const { store, base } = withStore({
    [OLD_MARKS]: legacyMarks({ '0': [0, 2] }, { '0': 4 }),
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: { '1': ['intent-from-source'] },
      place: { stage: '1', at: 1000 },
    }),
  });
  const result = loadProgress(store);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.marks['0'], [oldNames('0')[0], oldNames('0')[2]]);
  assert.deepEqual(result.value.marks['1'], ['intent-from-source']);
  assert.deepEqual(result.value.place, { stage: '1', at: 1000 });
  assert.equal(base.getItem(OLD_MARKS), null);
  assert.equal(parseProgress(base.getItem(PROGRESS_KEY)).kind, 'value');
});

await test('a new item after v1 stays unmarked and a removed item name is kept but not counted', () => {
  const { store } = withStore({
    [OLD_MARKS]: legacyMarks(
      { '0': oldNames('0').map((_, index) => index) },
      { '0': oldNames('0').length },
    ),
  });
  const result = loadProgress(store);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.marks['0'], oldNames('0'));
  const added = { '0': [...LESSON_CHECKS['0']!, 'new-check-after-v1'] };
  assert.equal(doneStages(result.value, added).has('0'), false);
  assert.equal(doneStages(result.value, { '0': [oldNames('0')[0]!] }).has('0'), true);
  const removed = mergeProgress(result.value, {
    version: 1,
    marks: { '0': ['removed-check'] },
  });
  assert.ok(removed.marks['0']?.includes('removed-check'));
  assert.equal(doneStages(removed, { '0': [oldNames('0')[0]!] }).has('0'), true);
});

await test('conversion uses the frozen table even when current order differs', () => {
  const order = oldNames('1');
  const reversed = [...order].reverse();
  assert.notDeepEqual(reversed, order);
  const legacy = parseLegacyProgress(legacyMarks({ '1': [1, 3] }, { '1': order.length }));
  assert.ok(legacy);
  const converted = convertLegacyProgress(legacy);
  assert.deepEqual(converted['1'], [order[1], order[3]]);
  const progress: Progress = { version: 1, marks: converted };
  assert.equal(doneStages(progress, { '1': reversed }).has('1'), false);
  assert.equal(doneStages(progress, { '1': [order[1]!, order[3]!] }).has('1'), true);
});

await test('a totals mismatch skips only that lesson; missing totals transfers within the table', () => {
  const { store } = withStore({
    [OLD_MARKS]: legacyMarks({ '0': [0, 1], '1': [0, 1] }, { '0': 99 }),
  });
  const result = loadProgress(store);
  assert.equal(result.ok, true);
  assert.equal(result.value.marks['0'], undefined);
  assert.deepEqual(result.value.marks['1'], [oldNames('1')[0], oldNames('1')[1]]);
});

await test('an unknown legacy progress key stays untouched and broken old JSON does not stop a valid one', () => {
  const { store, base } = withStore({
    'foreign-course:v1': legacyMarks({ unknown: [0] }, { unknown: 1 }),
    'broken-course:v1': '{',
    'good-course:v1': legacyMarks({ '0': [1] }, { '0': 4 }),
  });
  const result = loadProgress(store);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.marks['0'], [oldNames('0')[1]]);
  assert.equal(base.getItem('foreign-course:v1'), legacyMarks({ unknown: [0] }, { unknown: 1 }));
  assert.equal(base.getItem('broken-course:v1'), '{');
  assert.equal(base.getItem('good-course:v1'), null);
});

await test('broken JSON in the new progress key reads as empty, then the first write replaces it and old marks migrate', () => {
  const { store, base } = withStore({
    [PROGRESS_KEY]: '{',
    [OLD_MARKS]: legacyMarks({ '2': [0] }, { '2': 8 }),
  });
  const loaded = loadProgress(store);
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.value.marks['2'], [oldNames('2')[0]]);
  assert.equal(base.getItem(OLD_MARKS), null);
  const next = toggleProgressMark(store, '2', oldNames('2')[1]!);
  assert.equal(next.ok, true);
  assert.deepEqual(next.value.marks['2'], [oldNames('2')[0], oldNames('2')[1]]);
  const written = parseProgress(base.getItem(PROGRESS_KEY));
  assert.equal(written.kind, 'value');
  if (written.kind === 'value')
    assert.deepEqual(written.value.marks['2'], [oldNames('2')[0], oldNames('2')[1]]);
});

await test('both new and old progress keys are merged and re-running is harmless', () => {
  const { store, base } = withStore({
    [PROGRESS_KEY]: newMarks({ '0': [oldNames('0')[0]!] }),
    [OLD_MARKS]: legacyMarks({ '0': [0, 1], '1': [1] }, { '0': 4, '1': 5 }),
  });
  const first = loadProgress(store);
  assert.equal(first.ok, true);
  assert.deepEqual(first.value.marks['0'], [oldNames('0')[0], oldNames('0')[1]]);
  assert.deepEqual(first.value.marks['1'], [oldNames('1')[1]]);
  assert.equal(base.getItem(OLD_MARKS), null);
  const snapshot = base.getItem(PROGRESS_KEY);
  const second = loadProgress(store);
  assert.equal(second.ok, true);
  assert.equal(base.getItem(PROGRESS_KEY), snapshot);
  assert.deepEqual(second.value.marks, first.value.marks);
});

await test('a version newer than known blocks progress reads and writes and keeps the old key', () => {
  const newer = JSON.stringify({ version: 2, marks: {}, place: { stage: '0', at: 1 } });
  const { store, base } = withStore({
    [PROGRESS_KEY]: newer,
    [OLD_MARKS]: legacyMarks({ '0': [0] }, { '0': 4 }),
  });
  const result = loadProgress(store);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'newer');
  assert.equal(result.value.marks['0'], undefined);
  assert.equal(base.getItem(PROGRESS_KEY), newer);
  assert.notEqual(base.getItem(OLD_MARKS), null);
  const toggle = toggleProgressMark(store, '0', oldNames('0')[0]!);
  assert.equal(toggle.ok, false);
  assert.equal(toggle.reason, 'newer');
  assert.equal(base.getItem(PROGRESS_KEY), newer);
});

await test('closed or quota-failing progress storage returns blocked value and leaves the old key', () => {
  const { store, base } = withStore(
    { [OLD_MARKS]: legacyMarks({ '0': [0] }, { '0': 4 }) },
    'write',
  );
  const result = loadProgress(store);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blocked');
  assert.deepEqual(result.value.marks['0'], [oldNames('0')[0]]);
  assert.notEqual(base.getItem(OLD_MARKS), null);
  assert.equal(base.getItem(PROGRESS_KEY), null);
  const closed = withStore({ [OLD_MARKS]: legacyMarks({ '0': [0] }, { '0': 4 }) }, 'read');
  const blocked = loadProgress(closed.store);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'blocked');
  assert.notEqual(closed.base.getItem(OLD_MARKS), null);
  const toggled = toggleProgressMark(closed.store, '0', oldNames('0')[0]!);
  assert.equal(toggled.ok, false);
  assert.deepEqual(toggled.value.marks['0'], [oldNames('0')[0]]);
  assert.notEqual(closed.base.getItem(OLD_MARKS), null);
  const nullStore = loadProgress(null);
  assert.equal(nullStore.ok, false);
  assert.equal(nullStore.reason, 'blocked');
});

await test('a failed read-back keeps the old progress key and reports blocked with new value', () => {
  const raw = legacyMarks({ '0': [0] }, { '0': 4 });
  const result = loadProgress(memoryStorage({ [OLD_MARKS]: raw }));
  assert.equal(result.ok, true);
  const mismatchBase = memoryStorage({ [OLD_MARKS]: raw });
  const mismatch: StorageArea = {
    get length() {
      return mismatchBase.length;
    },
    key: (index) => mismatchBase.key(index),
    getItem: (key) => mismatchBase.getItem(key),
    setItem: (key, value) => mismatchBase.setItem(key, key === PROGRESS_KEY ? '{}' : value),
    removeItem: (key) => mismatchBase.removeItem(key),
  };
  const failed = loadProgress(mismatch);
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, 'blocked');
  assert.deepEqual(failed.value.marks['0'], [oldNames('0')[0]]);
  assert.notEqual(mismatchBase.getItem(OLD_MARKS), null);
});

await test('two tabs reading fresh progress keep both marks and storage event sees the new value', () => {
  const { store } = withStore();
  const first = toggleProgressMark(store, '0', oldNames('0')[0]!);
  assert.equal(first.ok, true);
  const second = toggleProgressMark(store, '0', oldNames('0')[1]!);
  assert.equal(second.ok, true);
  assert.deepEqual(second.value.marks['0'], [oldNames('0')[0], oldNames('0')[1]]);
  const stale: Progress = { version: 1, marks: { '0': [oldNames('0')[0]!] } };
  assert.deepEqual(toggleMark(stale, '0', oldNames('0')[1]!).marks['0'], [
    oldNames('0')[0],
    oldNames('0')[1],
  ]);
});

await test('legacy reading time migrates separately, merges by maximum and survives a newer or broken value', () => {
  const { store, base } = withStore({
    [OLD_TIME]: JSON.stringify({ '0': 90, '1': 30 }),
    [READING_KEY]: JSON.stringify({ version: 1, seconds: { '0': 60, '2': 20 } }),
  });
  const result = loadReading(store);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.seconds, { '0': 90, '1': 30, '2': 20 });
  assert.equal(base.getItem(OLD_TIME), null);
  assert.equal(
    base.getItem(READING_KEY),
    JSON.stringify({ version: 1, seconds: { '0': 90, '1': 30, '2': 20 } }),
  );

  const newer = withStore({
    [READING_KEY]: JSON.stringify({ version: 2, seconds: {} }),
    [OLD_TIME]: '{"0":10}',
  });
  const blocked = loadReading(newer.store);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'newer');
  assert.equal(newer.base.getItem(READING_KEY), JSON.stringify({ version: 2, seconds: {} }));
  assert.equal(newer.base.getItem(OLD_TIME), '{"0":10}');

  const broken = withStore({ [READING_KEY]: '{', [OLD_TIME]: '{"0":10}' });
  const migrated = loadReading(broken.store);
  assert.equal(migrated.ok, true);
  assert.deepEqual(migrated.value.seconds, { '0': 10 });
  assert.equal(broken.base.getItem(OLD_TIME), null);
});

await test('legacy reading ignores foreign keys and broken JSON; failure of one key does not stop the other', () => {
  const { store, base } = withStore({
    'foreign-course-time:v1': '{"unknown":10}',
    'broken-course-time:v1': '{',
    'good-course-time:v1': '{"0":40}',
    [OLD_MARKS]: legacyMarks({ '1': [0] }, { '1': 5 }),
  });
  const reading = loadReading(store);
  assert.equal(reading.ok, true);
  assert.deepEqual(reading.value.seconds, { '0': 40 });
  assert.equal(base.getItem('foreign-course-time:v1'), '{"unknown":10}');
  assert.equal(base.getItem('broken-course-time:v1'), '{');
  assert.equal(base.getItem('good-course-time:v1'), null);
  const progress = loadProgress(store);
  assert.equal(progress.ok, true);
  assert.deepEqual(progress.value.marks['1'], [oldNames('1')[0]]);
  assert.equal(base.getItem(OLD_MARKS), null);
});

await test('a quota failure on reading keeps the old time key and returns the value for memory', () => {
  const { store, base } = withStore({ [OLD_TIME]: '{"0":40}' }, 'write');
  const result = loadReading(store);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blocked');
  assert.deepEqual(result.value.seconds, { '0': 40 });
  assert.equal(base.getItem(OLD_TIME), '{"0":40}');
  assert.equal(base.getItem(READING_KEY), null);
  const closed = withStore({ [OLD_TIME]: '{"0":40}' }, 'read');
  const blocked = loadReading(closed.store);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'blocked');
  assert.equal(closed.base.getItem(OLD_TIME), '{"0":40}');
});

await test('reading migration checks the written value and leaves the old time key when read-back differs', () => {
  const base = memoryStorage({ [OLD_TIME]: '{"0":40}' });
  const mismatch: StorageArea = {
    get length() {
      return base.length;
    },
    key: (index) => base.key(index),
    getItem: (key) => base.getItem(key),
    setItem: (key, value) =>
      base.setItem(
        key,
        key === READING_KEY ? JSON.stringify({ version: 1, seconds: { '0': 1 } }) : value,
      ),
    removeItem: (key) => base.removeItem(key),
  };
  const result = loadReading(mismatch);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blocked');
  assert.deepEqual(result.value.seconds, { '0': 40 });
  assert.equal(base.getItem(OLD_TIME), '{"0":40}');
});

await test('progress and reading merge helpers are idempotent and keep only known lessons', () => {
  const left: Progress = { version: 1, marks: { '0': ['a'], unknown: ['x'] } };
  const right: Progress = { version: 1, marks: { '0': ['a', 'b'], '1': ['c'] } };
  const merged = mergeProgress(left, right);
  assert.deepEqual(merged, { version: 1, marks: { '0': ['a', 'b'], '1': ['c'] } });
  assert.deepEqual(mergeProgress(merged, merged), merged);
  assert.deepEqual(
    mergeReading(
      { version: 1, seconds: { '0': 10, unknown: 99 } },
      { version: 1, seconds: { '0': 5, '1': 7 } },
    ),
    { version: 1, seconds: { '0': 10, '1': 7 } },
  );
  assert.deepEqual(emptyProgress(), { version: 1, marks: {} });
});

await test('prototype-like keys in stored marks and seconds do not leak or resolve', () => {
  const nasty = '{"version":1,"marks":{"__proto__":["x"],"constructor":["y"],"0":["a"]}}';
  const parsed = parseProgress(nasty);
  assert.equal(parsed.kind, 'value');
  assert.deepEqual(parsed.value.marks, { '0': ['a'] });
  assert.equal(Object.hasOwn(parsed.value.marks, '__proto__'), false);
  assert.equal(parseProgress('{"version":1,"marks":{"0":["a"]}}').kind, 'value');
  const { store } = withStore();
  assert.equal(saveProgress(store, { version: 1, marks: { '0': ['a'] } }).ok, true);
  assert.deepEqual(toggleProgressMark(store, '0', 'a').value.marks, {});
  assert.equal(parseLegacyReading('{"__proto__":10}'), null);
});
