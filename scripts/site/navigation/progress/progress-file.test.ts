import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LESSON_CHECKS,
  type Progress,
  type Reading,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import {
  buildProgressFile,
  importProgressFile,
  MAX_PROGRESS_FILE_BYTES,
  progressFileName,
  readProgressFile,
  serializeProgressFile,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-file.ts';

const checks1 = LESSON_CHECKS['1'] ?? [];
const checks0 = LESSON_CHECKS['0'] ?? [];
const NOW = Date.UTC(2026, 11, 23, 10, 30);
const EMPTY: Progress = { version: 1, marks: {} };
const NO_TIME: Reading = { version: 1, seconds: {} };

const validFile = (value: Readonly<Record<string, unknown>>): string =>
  JSON.stringify({
    format: 'ai-pdlc-learning-progress',
    version: 1,
    exportedAt: '2026-12-23T10:30:00.000Z',
    marks: {},
    seconds: {},
    ...value,
  });

await test('a progress file has the dated name, the documented fields and no personal data', () => {
  const progress: Progress = {
    version: 1,
    marks: { '1': [...checks1], unknown: ['x'] },
    place: { stage: '1', at: 500, section: { anchor: 'step-04', number: 4 } },
  };
  const reading: Reading = { version: 1, seconds: { '1': 90.8, '0': 0 } };
  const file = buildProgressFile(progress, reading, NOW);
  assert.equal(progressFileName(NOW), 'ai-pdlc-progress-2026-12-23.json');
  assert.deepEqual(Object.keys(file), [
    'format',
    'version',
    'exportedAt',
    'marks',
    'place',
    'seconds',
  ]);
  assert.equal(file.format, 'ai-pdlc-learning-progress');
  assert.equal(file.version, 1);
  assert.equal(file.exportedAt, '2026-12-23T10:30:00.000Z');
  assert.deepEqual(file.marks, { '1': [...checks1] });
  assert.deepEqual(file.place, {
    stage: '1',
    at: 500,
    section: { anchor: 'step-04', number: 4 },
  });
  assert.deepEqual(file.seconds, { '1': 90, '0': 0 });
  assert.equal(JSON.stringify(file).includes('@'), false);
  assert.deepEqual(JSON.parse(serializeProgressFile(progress, reading, NOW)), file);
  const noPlace = buildProgressFile(EMPTY, NO_TIME, NOW);
  assert.equal('place' in noPlace, false);
  assert.deepEqual(noPlace.marks, {});
  assert.deepEqual(noPlace.seconds, {});
});

await test('a written file reads back as the same marks, place and seconds', () => {
  const progress: Progress = {
    version: 1,
    marks: { '0': [...checks0], '1': checks1.slice(0, 2) },
    place: { stage: '0', at: 123 },
  };
  const reading: Reading = { version: 1, seconds: { '0': 45, '1': 90 } };
  const raw = serializeProgressFile(progress, reading, NOW);
  assert.deepEqual(readProgressFile(raw), {
    ok: true,
    value: {
      marks: progress.marks,
      place: progress.place,
      seconds: reading.seconds,
      skippedNames: 0,
    },
  });
});

await test('an exported file drops unknown lessons and place and always reads back', () => {
  const progress: Progress = {
    version: 1,
    marks: { '1': [...checks1], unknown: ['x'] },
    place: { stage: 'unknown', at: 10 },
  };
  const reading: Reading = { version: 1, seconds: { '1': 90, unknown: 5 } };
  const file = buildProgressFile(progress, reading, NOW);
  assert.equal('place' in file, false);
  assert.deepEqual(file.marks, { '1': [...checks1] });
  assert.deepEqual(file.seconds, { '1': 90 });
  const read = readProgressFile(serializeProgressFile(progress, reading, NOW));
  assert.equal(read.ok, true);
  assert.deepEqual(read.value.marks, { '1': [...checks1] });
  assert.equal(read.value.place, undefined);
  assert.deepEqual(read.value.seconds, { '1': 90 });
  assert.equal(read.value.skippedNames, 0);
});

await test('unknown check names and unknown lessons are skipped and counted', () => {
  const raw = validFile({
    marks: {
      '1': [...checks1.slice(0, 1), 'future-check', 'another-future-check'],
      '0': [checks0[0] ?? 'x'],
      unknown: ['any', 'other'],
    },
    seconds: { '1': 60, unknown: 10 },
    place: { stage: 'unknown', at: 1 },
  });
  const read = readProgressFile(raw);
  assert.equal(read.ok, true);
  assert.deepEqual(read.value.marks, {
    '1': [checks1[0]],
    '0': [checks0[0]],
  });
  assert.deepEqual(read.value.seconds, { '1': 60 });
  assert.equal(read.value.place, undefined);
  assert.equal(read.value.skippedNames, 6);
});

await test('invalid names, shapes and anchors still fail with their reason', () => {
  for (const [bad, reason] of [
    [validFile({ marks: { '1': ['Bad_Name'] } }), 'bad-name'],
    [validFile({ marks: { BadLesson: ['any'] } }), 'bad-name'],
    [validFile({ seconds: { '1': 'ten' } }), 'wrong-shape'],
    [validFile({ seconds: { '1': 1.5 } }), 'wrong-shape'],
    [validFile({ marks: { '1': [7] } }), 'wrong-shape'],
    [validFile({ marks: [] }), 'wrong-shape'],
    [validFile({ exportedAt: '' }), 'wrong-shape'],
    [validFile({ place: { stage: '1', at: -1 } }), 'wrong-shape'],
    [validFile({ place: { stage: 'BadLesson', at: 1 } }), 'bad-name'],
    [
      validFile({ place: { stage: '1', at: 1, section: { anchor: 'step 1', number: 1 } } }),
      'bad-name',
    ],
  ] as const) {
    assert.deepEqual(readProgressFile(bad), { ok: false, reason }, reason);
  }
});

await test('eight kinds of a bad file return their reason and import writes nothing', () => {
  const current: Progress = { version: 1, marks: { '0': [...checks0] } };
  const reading: Reading = { version: 1, seconds: { '0': 30 } };
  const bad: readonly (readonly [string, string])[] = [
    ['x'.repeat(MAX_PROGRESS_FILE_BYTES + 1), 'too-large'],
    ['{', 'not-json'],
    [validFile({ format: 'other' }), 'wrong-format'],
    [validFile({ version: 2 }), 'wrong-version'],
    [validFile({ marks: { '1': 'not-a-list' } }), 'wrong-shape'],
    [validFile({ marks: { '1': ['Wrong Name'] } }), 'bad-name'],
    [validFile({ marks: { '1': ['Bad_Name'] } }), 'bad-name'],
    [JSON.stringify([1, 2, 3]), 'wrong-format'],
  ];
  for (const [raw, reason] of bad) {
    assert.deepEqual(importProgressFile(raw, current, reading), { ok: false, reason }, reason);
  }
  assert.deepEqual(current, { version: 1, marks: { '0': [...checks0] } });
  assert.deepEqual(reading, { version: 1, seconds: { '0': 30 } });
});

await test('importing adds marks, keeps the largest time and the later place without erasing anything', () => {
  const current: Progress = {
    version: 1,
    marks: { '0': [...checks0], '1': checks1.slice(0, 1) },
    place: { stage: '1', at: 500 },
  };
  const reading: Reading = { version: 1, seconds: { '0': 120, '1': 30 } };
  const raw = validFile({
    marks: { '1': checks1.slice(1, 3), '2': LESSON_CHECKS['2']?.slice(0, 1) ?? [] },
    place: { stage: '2', at: 900, section: { anchor: 'step-02', number: 2 } },
    seconds: { '0': 60, '1': 90, '2': 10 },
  });
  const result = importProgressFile(raw, current, reading);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.progress.marks['0'], [...checks0]);
  assert.equal(result.value.progress.marks['1']?.length, 3);
  assert.deepEqual(result.value.progress.marks['2'], LESSON_CHECKS['2']?.slice(0, 1));
  assert.deepEqual(result.value.progress.place, {
    stage: '2',
    at: 900,
    section: { anchor: 'step-02', number: 2 },
  });
  assert.deepEqual(result.value.reading.seconds, { '0': 120, '1': 90, '2': 10 });
  const older = importProgressFile(
    validFile({
      marks: { '3': LESSON_CHECKS['3']?.slice(0, 1) ?? [] },
      place: { stage: '0', at: 100 },
    }),
    result.value.progress,
    result.value.reading,
  );
  assert.equal(older.ok, true);
  assert.deepEqual(older.value.progress.place, result.value.progress.place);
  assert.equal(older.value.progress.marks['1']?.length, 3);
});

await test('a prototype-like key from the file does not pollute lessons or checks', () => {
  const raw =
    '{"format":"ai-pdlc-learning-progress","version":1,"exportedAt":"2026-12-23T10:30:00.000Z","marks":{"constructor":["x"],"__proto__":["y"]},"seconds":{}}';
  assert.deepEqual(readProgressFile(raw), { ok: false, reason: 'bad-name' });
  const polluted = readProgressFile(
    '{"format":"ai-pdlc-learning-progress","version":1,"exportedAt":"2026-12-23T10:30:00.000Z","marks":{"1":["to-string","has-own-property"]},"seconds":{}}',
  );
  assert.equal(polluted.ok, true);
  assert.deepEqual(polluted.value.marks, {});
  assert.equal(polluted.value.skippedNames, 2);
  assert.equal(Object.hasOwn(Object.prototype, 'x'), false);
});
