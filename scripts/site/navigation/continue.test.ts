import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  baseOf,
  continueHref,
  continueLabel,
  nextTargetFor,
  nextText,
  resolvePlace,
} from '../../../docs/pages/sdlc-development/route-strip/continue.ts';
import type { RouteStep } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { type Place } from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import { STEPS, STEPS_INTENT } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { importRussianEdition } from '../../i18n/edition/hooks.ts';

const stepOf = (steps: readonly RouteStep[], id: string): RouteStep => {
  const step = steps.find((entry) => entry.id === id);
  assert.ok(step, id);
  return step;
};

const placeAt = (stage: string, section?: Place['section']): Place => ({
  stage,
  at: 10,
  ...(section ? { section } : {}),
});

await test('a place resolves only on the map of its own course; the landing takes the latest of either', () => {
  const analysis = resolvePlace(placeAt('1'), 'analysis');
  assert.ok(analysis);
  assert.equal(analysis.step.id, '1');
  assert.equal(analysis.steps, STEPS);
  assert.equal(resolvePlace(placeAt('i1'), 'analysis'), undefined);
  const intent = resolvePlace(placeAt('i4'), 'intent');
  assert.ok(intent);
  assert.equal(intent.step.id, 'i4');
  assert.equal(intent.steps, STEPS_INTENT);
  assert.equal(resolvePlace(placeAt('1'), 'intent'), undefined);
  assert.equal(resolvePlace(placeAt('i1'), 'latest')?.steps, STEPS_INTENT);
  assert.equal(resolvePlace(placeAt('1'), 'latest')?.steps, STEPS);
  assert.equal(resolvePlace(placeAt('0a'), 'latest')?.steps, STEPS);
  assert.equal(resolvePlace(undefined, 'latest'), undefined);
  assert.equal(resolvePlace(placeAt('unknown'), 'latest'), undefined);
});

await test('the continue label names the step and its section, and the href keeps the page base', () => {
  const step = stepOf(STEPS, '3');
  const section = { anchor: 'step-02', number: 2 };
  assert.equal(continueLabel(step), 'Continue: Step\u00a03\u00a0· Change with OpenSpec');
  assert.equal(
    continueLabel(step, section),
    'Continue: Step\u00a03\u00a0· Change with OpenSpec, section 2',
  );
  assert.equal(continueHref(step, '', section), 's3-openspec.html#step-02');
  assert.equal(continueHref(step, './guides/', undefined), './guides/s3-openspec.html');
  assert.equal(baseOf('./guides/p1-zachem.html'), './guides/');
  assert.equal(baseOf('p1-zachem.html'), '');
  assert.equal(baseOf('folder/lesson.html'), 'folder/');
});

await test('the Russian edition builds the continue label and href from its own route data', async () => {
  const page = (name: string): string =>
    new URL(`../../../docs/pages/sdlc-development/route-strip/${name}`, import.meta.url).href;
  const russian = await importRussianEdition<{
    continueLabel: typeof continueLabel;
    continueHref: typeof continueHref;
    resolvePlace: typeof resolvePlace;
  }>(page('continue.ts'));
  const steps = await importRussianEdition<{ STEPS: readonly RouteStep[] }>(page('steps.ts'));
  const step = steps.STEPS.find((entry) => entry.id === '3');
  assert.ok(step);
  const section = { anchor: 'step-02', number: 2 };
  assert.match(
    russian.continueLabel(step, section),
    /^Продолжить: Шаг\u00a03\u00a0· .+, раздел 2$/u,
  );
  assert.equal(russian.continueHref(step, '', section), 's3-openspec.html#step-02');
  assert.equal(russian.resolvePlace(placeAt('i4'), 'analysis'), undefined);
});

await test('the next link appears only after the lesson is passed and follows the one route path', () => {
  const three = stepOf(STEPS, '3');
  assert.equal(nextTargetFor(three, STEPS, new Set()), undefined);
  const passed = nextTargetFor(three, STEPS, new Set(['3']));
  assert.ok(passed);
  assert.equal(passed.href, 's4-team.html');
  assert.equal(nextText(passed), 'Next: Step\u00a04\u00a0· Product team');
  const afterFive = nextTargetFor(stepOf(STEPS, '3-star'), STEPS, new Set(['3-star']));
  assert.ok(afterFive);
  assert.equal(afterFive.href, 'a1-architecture.html');
  assert.equal(nextText(afterFive), 'Next: Development\u00a0· Architecture and design');
  const end = nextTargetFor(stepOf(STEPS, 'observation'), STEPS, new Set(['observation']));
  assert.ok(end);
  assert.equal(end.href, 'index.html#course-map');
  assert.equal(nextText(end), 'Next: Course map');
  const intentEnd = nextTargetFor(stepOf(STEPS_INTENT, 'i4'), STEPS_INTENT, new Set(['i4']));
  assert.ok(intentEnd);
  assert.equal(intentEnd.href, 'p1-zachem.html');
  assert.equal(nextText(intentEnd), 'Next: Preparation for analysis');
});
