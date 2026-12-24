import assert from 'node:assert/strict';
import test from 'node:test';

import { readLearningEnhancementsCss } from '../../site/build/learning-enhancements-css.ts';
import { readGuideSource } from '../learner-guide/learner-guide-test-support.ts';

await test('collapsed step blocks share one visible expand marker with keyboard focus', async () => {
  const css = await readLearningEnhancementsCss();
  const folds = /:is\(([^)]*)\)\s*> summary::before \{\s*content: '';/u.exec(css)?.[1] ?? '';
  for (const fold of ['.step-screenshots', '.step-trouble', '.step-platforms', '.beginner-extra'])
    assert.ok(folds.split(/,\s*/u).includes(fold.trim()), `${fold} has the shared expand marker`);
  assert.match(css, /summary:focus-visible\s*\{\s*outline:\s*3px/u);
  const source = await readGuideSource();
  assert.match(source, /terminal-copy/u, 'terminal command blocks get a copy button');
  assert.match(
    source,
    /closest\("\.step-example, \.terminal-copy"\)/u,
    'the copy handler serves both block kinds',
  );
});
