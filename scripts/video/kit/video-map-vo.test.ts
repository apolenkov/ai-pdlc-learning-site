import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pausesBetweenRows } from '../../../video/block-map/film/tools/build-vo.ts';
import { type Row, rowTimes, type Voice } from '../../../video/block-map/film/tools/narration.ts';
import type { Alignment } from '../../../video/block-map/film/tools/vo-normalize.ts';

const VOICES = ['ru', 'en'] as const satisfies readonly Voice[];

const alignmentOf = (text: string): Alignment => {
  const characters = Array.from(text);
  return {
    characters,
    character_start_times_seconds: characters.map((_, index) => index),
    character_end_times_seconds: characters.map((_, index) => index + 0.5),
  };
};

const rows: readonly Row[] = [
  { ru: 'Раз два', en: 'One two', he: 'אחד שתיים' },
  { ru: 'Три', en: 'Three', he: 'שלוש' },
  { ru: 'Четыре пять', en: 'Four five', he: 'ארבע חמש' },
];

const adjustedStarts = (starts: readonly number[], pauses: readonly number[]): number[] => {
  let shift = 0;
  return starts.map((start, index) => {
    if (index > 0) shift += pauses[index - 1] ?? 0;
    return start + shift;
  });
};

await test('rowTimes returns the span of every narration row in a matching recording', () => {
  for (const voice of VOICES) {
    const spoken = rows.map((row) => row[voice]).join(' ');
    const times = rowTimes(rows, voice, alignmentOf(spoken));
    let offset = 0;
    for (const [index, row] of rows.entries()) {
      const last = offset + row[voice].length - 1;
      assert.deepEqual(times[index], { start: offset, end: last + 0.5 });
      offset = last + 2;
    }
  }
});

await test('rowTimes rejects a recording whose words differ from narration.json', () => {
  assert.throws(
    () => rowTimes(rows, 'ru', alignmentOf('Раз два Три Четыре')),
    /The ru recording and narration\.json differ/u,
  );
});

await test('pausesBetweenRows brings every row of both voices to the same start', () => {
  const starts: Record<Voice, number[]> = {
    ru: [0, 10, 20, 24],
    en: [0, 8, 25, 32],
  };
  const pauses = pausesBetweenRows(starts);
  assert.deepEqual(pauses, { ru: [0, 7, 3], en: [2, 0, 0] });
  const adjusted = {
    ru: adjustedStarts(starts.ru, pauses.ru),
    en: adjustedStarts(starts.en, pauses.en),
  };
  assert.deepEqual(adjusted, { ru: [0, 10, 27, 34], en: [0, 10, 27, 34] });
});
