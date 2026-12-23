import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LESSON_CHECKS,
  type Progress,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import {
  fileFailure,
  importMessage,
  progressSummary,
} from '../../../docs/pages/sdlc-development/route-strip/progress-panel.ts';
import { STEPS, STEPS_INTENT } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { importRussianEdition } from '../../i18n/edition/hooks.ts';

const withMarks = (...lessons: readonly string[]): Progress => ({
  version: 1,
  marks: Object.fromEntries(
    lessons.map((lesson) => [lesson, [...(LESSON_CHECKS[lesson] ?? [])]] as const),
  ),
});

await test('the summary counts required steps and adds film minutes by passed and required lessons', () => {
  const clean = progressSummary(STEPS, withMarks());
  assert.equal(clean.steps, '0 of 10 required steps passed.');
  assert.equal(clean.video, 'Video: 0 min watched, 29 min left.');
  const one = progressSummary(STEPS, withMarks('1'));
  assert.equal(one.steps, '1 of 10 required steps passed.');
  assert.equal(one.video, 'Video: 5 min watched, 24 min left.');
  const withBranch = progressSummary(STEPS, withMarks('1', '4-new'));
  assert.equal(withBranch.steps, '1 of 10 required steps passed.');
  assert.equal(withBranch.video, 'Video: 9 min watched, 24 min left.');
  const intent = progressSummary(STEPS_INTENT, withMarks());
  assert.equal(intent.steps, '0 of 4 required steps passed.');
  assert.equal(intent.video, 'Video: 0 min watched, 13 min left.');
});

await test('a route without film minutes leaves the video part out', () => {
  const silent = STEPS.map((step) => ({ ...step, seconds: null }));
  const summary = progressSummary(silent, withMarks('1'));
  assert.equal(summary.steps, '1 of 10 required steps passed.');
  assert.equal(summary.video, undefined);
});

await test('the file result names mark and skip counts and each error has plain words', () => {
  assert.equal(importMessage(12, 2), 'Added 12 marks; 2 unknown items skipped');
  assert.equal(importMessage(1, 0), 'Added 1 mark');
  assert.equal(importMessage(5, 1), 'Added 5 marks; 1 unknown item skipped');
  const reasons = [
    'too-large',
    'not-json',
    'wrong-format',
    'wrong-version',
    'wrong-shape',
    'bad-name',
  ] as const;
  const messages = reasons.map((reason) => fileFailure(reason));
  assert.equal(new Set(messages).size, reasons.length);
  assert.equal(fileFailure('not-json'), 'Not JSON');
});

await test('the Russian edition translates the summary, the file result and the errors', async () => {
  const page = (name: string): string =>
    new URL(`../../../docs/pages/sdlc-development/route-strip/${name}`, import.meta.url).href;
  const russian = await importRussianEdition<{
    progressSummary: typeof progressSummary;
    importMessage: typeof importMessage;
    fileFailure: typeof fileFailure;
  }>(page('progress-panel.ts'));
  const summary = russian.progressSummary(STEPS, withMarks('1'));
  assert.equal(summary.steps, 'Пройдено 1 из 10 обязательных шагов.');
  assert.equal(summary.video, 'Видео: 5 мин просмотрено, 24 мин осталось.');
  assert.equal(russian.importMessage(12, 2), 'Добавлено 12 отметок; 2 незнакомых пункта пропущено');
  assert.equal(russian.importMessage(1, 0), 'Добавлена 1 отметка');
  assert.equal(russian.fileFailure('not-json'), 'Не JSON');
});
