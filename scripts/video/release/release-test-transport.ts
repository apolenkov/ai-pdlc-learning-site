import assert from 'node:assert/strict';
import { basename } from 'node:path';

import { MEDIA_RELEASE } from './media-release.ts';

// The child process exercises the real manifest checks before transport to the fixture server.
const destination = new URL(process.argv.at(-1) ?? '');
assert.equal(destination.hostname, '127.0.0.1');
const request = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  assert.equal(input, `${MEDIA_RELEASE}/${basename(destination.pathname)}`);
  return request(destination, init);
};
