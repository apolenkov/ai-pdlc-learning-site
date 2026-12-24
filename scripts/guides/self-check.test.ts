import assert from 'node:assert/strict';
import test from 'node:test';

import { stage } from '../../docs/pages/sdlc-development/guides/content/stage-1/stage-1.ts';
import { checkList } from '../../docs/pages/sdlc-development/guides/renderer/page/self-check.ts';
import type { LearnerGuide } from '../learner-guide-types.ts';

const answer = { expected: 'E', reason: 'R', otherwise: 'O', section: 'step-02' };

await test('a self-check item folds its answer under itself and links back to the step', () => {
  const html = checkList({ ...stage, check: [{ id: 'one', text: 'Check one.', answer }] });
  assert.match(
    html,
    /<li data-check="one">Check one\.<details class="[^"]*check-answer"><summary>/u,
  );
  assert.doesNotMatch(html, /<details[^>]* open/u);
  const title = stage.steps[1]?.title ?? '';
  assert.ok(title && html.includes(`<a href="#step-02">${title}</a>`), html);
});

await test('an answer that points to a missing step stops the build and names the item', () => {
  const lost: LearnerGuide = {
    ...stage,
    check: [{ id: 'lost', text: 'Lost.', answer: { ...answer, section: 'step-99' } }],
  };
  assert.throws(() => checkList(lost), /lost.*step-99/u);
});
