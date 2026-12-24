import assert from 'node:assert/strict';
import { test } from 'node:test';

import { htmlTokens } from '../../../docs/pages/sdlc-development/guides/renderer/text/html-text.ts';

await test('HTML splits into comments, tags and text, and nothing is lost', () => {
  const html = '<!-- a > b --><a title="1 > 0" href=\'x\'>text</a> 2 < 3<br>';
  const tokens = htmlTokens(html);
  assert.deepEqual(tokens, [
    '<!-- a > b -->',
    '<a title="1 > 0" href=\'x\'>',
    'text',
    '</a>',
    ' 2 ',
    '<',
    ' 3',
    '<br>',
  ]);
  assert.equal(tokens.join(''), html);
});

await test(
  'a tag that is never closed takes no more time than its length',
  { timeout: 2000 },
  () => {
    const html = `<a${'!'.repeat(5000)}`;
    assert.deepEqual(htmlTokens(html), ['<', `a${'!'.repeat(5000)}`]);
  },
);
