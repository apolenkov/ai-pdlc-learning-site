import assert from 'node:assert/strict';
import { test } from 'node:test';

import { areaInView } from '../../../../docs/pages/sdlc-development/landing.ts';

const FRAME = { frameBottom: 76, left: 900 };

await test('the menu marks the map until the reference reaches the frame', () => {
  assert.equal(areaInView({ ...FRAME, referenceTop: 1200 }), 'map');
  assert.equal(areaInView({ ...FRAME, referenceTop: 141 }), 'map');
  assert.equal(areaInView({ ...FRAME, referenceTop: 140 }), 'reference');
  assert.equal(areaInView({ ...FRAME, referenceTop: -300 }), 'reference');
});

await test('at the end of the page the reference is current even below the frame', () => {
  assert.equal(areaInView({ frameBottom: 76, referenceTop: 400, left: 1.5 }), 'reference');
  assert.equal(areaInView({ frameBottom: 76, referenceTop: 400, left: 3 }), 'map');
});
