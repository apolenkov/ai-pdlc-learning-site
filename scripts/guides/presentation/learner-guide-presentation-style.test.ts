import assert from 'node:assert/strict';
import test from 'node:test';
import { readGuideSource } from '../learner-guide-test-support.ts';
import { readLearningEnhancementsCss } from '../../site/build/learning-enhancements-css.ts';

await test('collapsed step blocks share one visible expand marker with keyboard focus', async () => {
  const css = await readLearningEnhancementsCss();
  const marker = css.indexOf('> summary::before');
  assert.ok(marker > 0, 'the shared expand marker rule exists');
  assert.ok(css.slice(0, marker).includes('.step-screenshots'));
  assert.ok(css.slice(0, marker).includes('.step-trouble'));
  assert.ok(css.slice(0, marker).includes('.step-platforms'));
  assert.ok(css.slice(0, marker).includes('.beginner-extra'));
  assert.match(css, /summary:focus-visible\s*\{\s*outline:\s*3px/u);
  const source = await readGuideSource();
  assert.match(source, /terminal-copy/u, 'terminal command blocks get a copy button');
  assert.match(
    source,
    /closest\("\.step-example, \.terminal-copy"\)/u,
    'the copy handler serves both block kinds',
  );
});
