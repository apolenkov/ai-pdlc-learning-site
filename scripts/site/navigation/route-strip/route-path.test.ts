import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { renderFooterLinks } from '../../../../docs/pages/sdlc-development/guides/renderer/page/navigation.ts';
import routeSteps from '../../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { renderFinale } from '../../../../docs/pages/sdlc-development/route-strip/finale.ts';
import {
  allRequiredMarked,
  branchesAfter,
  nextStep,
  nextTargets,
  previousStep,
  requiredSteps,
  targetLabel,
} from '../../../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS, STEPS_INTENT } from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { guideContent } from '../../../guides/guide-content.ts';
import { planCoursePages } from '../../build/pages/course-pages.ts';

const analysisNext: Readonly<Record<string, string>> = {
  '0': 'p2-git.html',
  '0a': 'p3-sdd.html',
  sdd: 'p4-metarepository.html',
  metarepo: 'intent.html',
  '1': 's2-review.html',
  '2': 's3-openspec.html',
  '3': 's4-team.html',
  '4-team': 's4-product.html',
  '3-star': 's4a-new.html',
  '4-new': 'a1-architecture.html',
  '4-legacy': 'a1-architecture.html',
  architecture: 'd1-delivery.html',
  delivery: 't1-testing.html',
  testing: 'r1-release.html',
  release: 'o1-observation.html',
  observation: '../index.html#sdlc',
};

const intentNext: Readonly<Record<string, string>> = {
  i1: 'i2-bounds.html',
  i2: 'i3-plan.html',
  i3: 'i4-accept.html',
  i4: 's1-git.html',
};

await test('one path leads every analysis lesson to its next and previous lesson', () => {
  for (const [id, href] of Object.entries(analysisNext))
    assert.equal(nextTargets(STEPS, id)[0]?.href, href, `${id}: next`);
  assert.equal(previousStep(STEPS, '0')?.id, undefined);
  assert.equal(previousStep(STEPS, '4-new')?.id, '3-star');
  assert.equal(previousStep(STEPS, '4-legacy')?.id, '3-star');
  assert.equal(previousStep(STEPS, 'architecture')?.id, '3-star');
  assert.equal(previousStep(STEPS, 'delivery')?.id, 'architecture');
  assert.equal(previousStep(STEPS, 'testing')?.id, 'delivery');
  assert.equal(previousStep(STEPS, 'observation')?.id, 'release');
  assert.equal(nextStep(STEPS, 'observation'), undefined);
});

await test('step 5 leads to 6a or 6b, both lead to architecture and the way back from it is step 5', () => {
  assert.deepEqual(
    nextTargets(STEPS, '3-star').map(({ href }) => href),
    ['s4a-new.html', 's4b-legacy.html'],
  );
  assert.deepEqual(
    branchesAfter(STEPS, '3-star').map((step) => step.id),
    ['4-new', '4-legacy'],
  );
  assert.deepEqual(branchesAfter(STEPS, '4-new'), []);
  for (const id of ['4-new', '4-legacy'])
    assert.deepEqual(
      nextTargets(STEPS, id).map(({ href }) => href),
      ['a1-architecture.html'],
      id,
    );
  assert.equal(previousStep(STEPS, 'architecture')?.id, '3-star');
});

await test('the way back from step 1 of analysis is the last lesson of intent', () => {
  assert.equal(previousStep(STEPS, '1')?.id, 'i4');
  assert.match(renderFooterLinks('1'), /id="prev-stage" rel="prev" href="i4-accept\.html"/u);
});

await test('the intent path ends with one link to step 1 of analysis, the preparation with one link to intent', () => {
  for (const [id, href] of Object.entries(intentNext))
    assert.equal(nextTargets(STEPS_INTENT, id)[0]?.href, href, `${id}: next`);
  assert.deepEqual(
    nextTargets(STEPS_INTENT, 'i4').map((target) => [target.href, targetLabel(target, false)]),
    [['s1-git.html', 'Шаг\u00a01\u00a0· Требования в Git']],
  );
  for (const steps of [STEPS, STEPS_INTENT])
    assert.deepEqual(
      nextTargets(steps, 'metarepo').map((target) => [target.href, targetLabel(target)]),
      [['intent.html', 'Намерение и\u00a0план']],
    );
  assert.equal(previousStep(STEPS_INTENT, 'i1')?.id, 'metarepo');
  assert.equal(previousStep(STEPS_INTENT, 'i4')?.id, 'i3');
});

const lastHrefOf = (id: string): string => {
  const target = nextTargets(id.startsWith('i') ? STEPS_INTENT : STEPS, id)[0];
  assert.ok(target, `${id}: next target`);
  return id === '0a' ? '#lesson-check' : target.href;
};

await test('every lesson keeps its last step link on the path, except 0a that points to its own self-check', () => {
  for (const [id, guide] of Object.entries(guideContent.stages)) {
    const lastStep = guide.steps.at(-1);
    assert.ok(lastStep, `${id}: last step`);
    // The Markdown and GitLab preparation is a help guide: its last link offers its own self-check.
    assert.equal(lastStep.nextUse.href, lastHrefOf(id), `${id}: last link`);
  }
});

await test('required lessons are listed explicitly; optional lessons stay outside completion and minutes', () => {
  const required = routeSteps.filter((step) => step.required).map((step) => step.id);
  assert.deepEqual(required, [
    '1',
    '2',
    '3',
    '4-team',
    '3-star',
    'architecture',
    'delivery',
    'testing',
    'release',
    'observation',
    'i1',
    'i2',
    'i3',
    'i4',
  ]);
  assert.deepEqual(
    routeSteps.filter((step) => !step.required).map((step) => step.id),
    ['0', '0a', 'sdd', 'metarepo', '4-new', '4-legacy'],
  );
  assert.deepEqual(
    requiredSteps(STEPS).map((step) => step.id),
    required.filter((id) => !id.startsWith('i')),
  );
  const analysisRequired = requiredSteps(STEPS).map((step) => step.id);
  assert.equal(allRequiredMarked(STEPS, new Set(analysisRequired)), true);
  assert.equal(
    allRequiredMarked(STEPS, new Set(analysisRequired.filter((id) => id !== 'observation'))),
    false,
  );
  assert.equal(allRequiredMarked(STEPS_INTENT, new Set(['i1', 'i2', 'i3', 'i4'])), true);
  assert.equal(allRequiredMarked(STEPS_INTENT, new Set(['i1', 'i2', 'i3'])), false);
});

await test('the lesson footer of step 5 offers 6a first and 6b, neither as optional', () => {
  const html = renderFooterLinks('3-star');
  assert.match(html, /id="next-stage" href="s4a-new\.html">6а[^<]* →<\/a>/u);
  assert.match(html, /href="s4b-legacy\.html">6б[^<]* →<\/a>/u);
  assert.doesNotMatch(html, /a1-architecture|по желанию|optional/u);
});

await test('the worked Intent 1 exists at the address used by the last card', async () => {
  const html = renderFinale(STEPS_INTENT, new Set(), { totalSeconds: 1200 });
  const href = /route-finale__check[\s\S]*?<a href="([^"]+)"/u.exec(html)?.[1];
  assert.ok(href, 'the last card links to the worked Intent 1');
  assert.equal(existsSync(`docs/pages/sdlc-development/guides/${href}`), false);
  const pages = await planCoursePages();
  assert.ok(
    pages.some((entry) => entry.path === `guides/${href}`),
    `${href} is generated by the build`,
  );
});
