import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { routeState } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  renderStrip,
  STEPS,
  STEPS_INTENT,
} from '../../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { renderGuide } from '../../../guides/learner-guide/learner-guide-test-support.ts';

await test('every guide has just its own current dot even with saved progress', () => {
  for (const steps of [STEPS, STEPS_INTENT]) {
    const done = new Set(steps.map((step) => step.id));
    for (const step of steps) {
      const strip = renderStrip(steps, routeState(steps, step.id, done), step.id);
      const current = [
        ...strip.matchAll(/<a class="course-route__dot" href="([^"]+)"[^>]* aria-current="step"/gu),
      ];
      assert.deepEqual(
        current.map((m) => m[1]),
        [step.href],
      );
    }
  }
});

await test('the OpenSpec exercise crops the original and opens the full-resolution capture', async () => {
  const html = await renderGuide('3');
  const src = 'assets/route-r3-vscode-cumulative-contract.png';
  const shot = /<a[^>]*class="shot-crop"[^>]*><img[^>]*><\/a>/u.exec(html)?.[0];
  assert.ok(shot);
  assert.ok(shot.includes(`href="${src}"`));
  assert.ok(shot.includes(`src="${src}"`));
  assert.ok(shot.includes('aspect-ratio:942/690'));
  assert.doesNotMatch(shot, /srcset=/u);
});
