import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keepInPlace } from '../../../docs/pages/sdlc-development/guides/renderer/figures/figures.ts';

/** A button whose place on the screen follows the height of the step above it. */
const buttonUnder = (step: { height: number }) => ({
  getBoundingClientRect: () => ({ top: step.height }),
});

await test('the button of a step diagram stays in place when the next step is shorter or longer', () => {
  for (const [from, to] of [
    [900, 300],
    [300, 900],
  ] as const) {
    const step = { height: from };
    const scrolled: number[] = [];
    keepInPlace(
      buttonUnder(step),
      () => {
        step.height = to;
      },
      (top) => scrolled.push(top),
    );
    assert.deepEqual(scrolled, [to - from]);
  }
});

await test('steps of one height do not scroll the page', () => {
  const scrolled: number[] = [];
  keepInPlace(
    buttonUnder({ height: 500 }),
    () => undefined,
    (top) => scrolled.push(top),
  );
  assert.deepEqual(scrolled, []);
});
