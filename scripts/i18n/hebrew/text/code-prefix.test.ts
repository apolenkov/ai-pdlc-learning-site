import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attachHebrewPrefix } from '../../core.ts';

await test('a Hebrew prefix stays attached to the code after it', () => {
  assert.equal(attachHebrewPrefix('פתחו את הקובץ ב '), 'פתחו את הקובץ ב');
  assert.equal(attachHebrewPrefix('הענף של\u05be '), 'הענף של\u05be');
});

await test('the separate word “of” keeps its space before the code', () => {
  assert.equal(attachHebrewPrefix('המשמעות של '), 'המשמעות של ');
});
