// The classifier of vo-gaps.ts answers with a fixed shape; findGaps and its consumers compare the
// verdict strictly, so a verdict never grows a spare key.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { classify } from '../../../video/_shared/tools/voice/vo-gaps.ts';

const single = {
  characters: ['a'],
  character_start_times_seconds: [1],
  character_end_times_seconds: [2],
};

await test('silence outside the speech is an edge verdict with nothing but its kind', () => {
  assert.deepEqual(classify(single, { start: 0, end: 0.2 }), { kind: 'edge' });
  assert.deepEqual(classify(single, { start: 2.4, end: 2.8 }), { kind: 'edge' });
});

await test('silence inside the speech names the punctuation it stands after', () => {
  const spoken = {
    characters: ['a', '.', 'b'],
    character_start_times_seconds: [0, 0.1, 0.5],
    character_end_times_seconds: [0.05, 0.15, 0.55],
  };
  assert.deepEqual(classify(spoken, { start: 0.2, end: 0.4 }), {
    kind: 'punct',
    sentence: true,
    after: '.',
  });
  const noPunctuation = {
    characters: ['a', 'b'],
    character_start_times_seconds: [0, 1],
    character_end_times_seconds: [0.1, 1.1],
  };
  assert.deepEqual(classify(noPunctuation, { start: 0.4, end: 0.6 }), { kind: 'off', after: '' });
});
