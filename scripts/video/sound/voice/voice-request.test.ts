import assert from 'node:assert/strict';
import { test } from 'node:test';

import { requestBody } from '../../../../video/_shared/tools/voice/voice.ts';

const blocks = { '1': 'First block text', '2': 'Second block text' };

await test('a generated previous block is passed on by its request id', () => {
  const body = requestBody(blocks, '2', { id: '1', requestId: 'req-1' });
  assert.deepEqual(body.previous_request_ids, ['req-1']);
  assert.equal(body.previous_text, undefined, 'a stitched request needs no raw previous text');
  assert.equal(body.next_text, undefined, 'block 2 is the last one');
});

await test('an empty request id is not a request: the previous text is sent instead', () => {
  const body = requestBody(blocks, '2', { id: '1', requestId: '' });
  assert.equal(body.previous_request_ids, undefined, 'an empty id is not a valid request id');
  assert.equal(body.previous_text, 'First block text');
});

await test('a previous block of another id falls back to its text', () => {
  const body = requestBody(blocks, '2', { id: '9', requestId: 'req-9' });
  assert.equal(body.previous_request_ids, undefined);
  assert.equal(body.previous_text, 'First block text');
});
