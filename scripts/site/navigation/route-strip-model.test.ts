import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  buildRoute,
  GROUP_WORDS,
  minutes,
  routeLabel,
  routeState,
  routeTotal,
} from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { STEPS, STEPS_INTENT } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';

const ids = [
  ...courseNames.route.map((step) => step.id),
  ...courseNames.branches.map((branch) => branch.id),
];
// 60 s per film except step 3 (no manifest yet): sums stay easy to read.
const durations = Object.fromEntries(
  ids.map((id) => [id, ['3', 'metarepo'].includes(id) ? null : 60]),
);
const steps = buildRoute(courseNames, durations);
const states = (current: string | null, done: string[] = []) =>
  routeState(steps, current, new Set(done)).states;

await test('the route keeps preparation unnumbered and follows steps 1–7 with both branches of step 6', () => {
  assert.deepEqual(
    steps.map((step) => step.code),
    [
      'П1',
      'П2',
      'П3',
      'П4',
      'С1',
      'С2',
      'С3',
      'С4-команда',
      'С5',
      'С4а',
      'С4б',
      'А1',
      'Д1',
      'Т1',
      'В1',
      'Н1',
    ],
  );
  assert.deepEqual(
    steps.filter((step) => step.branchOf).map((step) => [step.code, step.branchOf]),
    [
      ['С4а', '6'],
      ['С4б', '6'],
    ],
  );
  assert.equal(steps[0]!.href, 'p1-zachem.html');
  assert.equal(steps[0]!.title, 'Зачем меняем процесс');
  assert.deepEqual(GROUP_WORDS, {
    prep: 'Подготовка',
    practice: 'Практика',
    after: 'Разработка',
    check: 'Проверка и выпуск',
  });
  assert.deepEqual(
    steps.map((step) => step.number),
    ['', '', '', '', '1', '2', '3', '4', '5', '6а', '6б', '', '7', '', '', ''],
  );
  assert.equal(routeTotal(steps), 7);
  assert.equal(routeTotal(steps.filter((step) => !step.number)), 0);
  assert.equal(routeLabel(steps[1]!), 'Подготовка\u00a0· Markdown, Git, GitLab');
  assert.equal(routeLabel(steps[1]!, true), 'Подготовка\u00a0· Markdown, Git, GitLab');
  assert.equal(routeLabel(steps[4]!), 'Шаг\u00a01\u00a0· Требования в Git');
  assert.equal(routeLabel(steps[4]!, true), '1\u00a0· Требования в Git');
});

await test('required lessons come from the route itself and list the optional ones separately', async () => {
  const parsed: unknown = JSON.parse(
    // The committed route is the source of the strip; the same list is rendered there.
    await readFile('docs/pages/sdlc-development/guides/route-steps.json', 'utf8'),
  );
  assert.ok(Array.isArray(parsed));
  const route = parsed.map((entry: unknown) => {
    assert.ok(entry && typeof entry === 'object');
    const id: unknown = Reflect.get(entry, 'id');
    const required: unknown = Reflect.get(entry, 'required');
    assert.ok(typeof id === 'string');
    assert.ok(typeof required === 'boolean');
    return { id, required };
  });
  assert.deepEqual(
    route.filter((step) => step.required).map((step) => step.id),
    [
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
    ],
  );
  assert.deepEqual(
    route.filter((step) => !step.required).map((step) => step.id),
    ['0', '0a', 'sdd', 'metarepo', '4-new', '4-legacy'],
  );
  assert.ok(steps.filter((step) => step.group === 'prep').every((step) => !step.required));
  assert.ok(steps.filter((step) => step.branchOf).every((step) => !step.required));
});

const assertCleanStep = (view: typeof STEPS, step: (typeof STEPS)[number]): void => {
  const state = routeState(view, step.id, new Set());
  for (const entry of view)
    assert.equal(
      state.states[entry.id],
      entry.id === step.id ? 'current' : 'ahead',
      `${step.id}: ${entry.id}`,
    );
  assert.equal(state.passedSeconds, 0, step.id);
};

await test('a clean browser has no passed lesson on any of the twenty lessons, even on step 7', () => {
  const views = [STEPS, STEPS_INTENT];
  const seen = new Set<string>();
  for (const view of views)
    for (const step of view) {
      seen.add(step.id);
      assertCleanStep(view, step);
    }
  assert.equal(seen.size, 20);
});

await test('only a lesson with all its marks is passed, wherever it stands on the route', () => {
  const s = states('delivery', ['3-star', '4-new']);
  assert.equal(s['3-star'], 'passed');
  assert.equal(s['4-new'], 'passed');
  assert.equal(s['4-legacy'], 'ahead');
  assert.equal(s['2'], 'ahead');
  assert.equal(s.delivery, 'current');
  assert.equal(routeState(steps, 'delivery', new Set(['delivery'])).passedSeconds, 60);
});

await test('marked minutes count passed lessons only, optional ones included; left minutes count required unpassed ones', () => {
  // Marked 1 and 6a while step 7 is open: exactly those two films count as passed.
  const marked = routeState(steps, 'delivery', new Set(['1', '4-new']));
  assert.equal(marked.passedSeconds, 120);
  assert.equal(marked.leftSeconds, 480);
  // Empty route: nine required films (step 3 has no manifest) remain; prep and branches are left out.
  const bare = routeState(steps, 'delivery', new Set());
  assert.equal(bare.passedSeconds, 0);
  assert.equal(bare.leftSeconds, 540);
  // Optional prep lessons add to passed minutes without touching the required remainder.
  assert.equal(routeState(steps, '2', new Set(['0', '0a'])).passedSeconds, 120);
  assert.equal(routeState(steps, '2', new Set(['0', '0a'])).leftSeconds, 540);
  // The current lesson counts when it is marked passed too.
  assert.equal(routeState(steps, '2', new Set(['2'])).passedSeconds, 60);
});

await test('on a branch page the parent and the other branch stay distinct and unmarked ones are not passed', () => {
  const state = routeState(steps, '4-new', new Set());
  assert.equal(state.states['3-star'], 'ahead');
  assert.equal(state.states['4-new'], 'current');
  assert.equal(state.states['4-legacy'], 'ahead');
  assert.equal(state.leftSeconds, 540);
});

await test('on the map nothing is current and a film without a manifest never enters the sums', () => {
  const state = routeState(steps, null, new Set());
  assert.ok(Object.values(state.states).every((value) => value === 'ahead'));
  assert.equal(state.group, null);
  assert.equal(state.passedSeconds, 0);
  assert.equal(state.leftSeconds, 540);
});

await test('both branches of step 6 need their own mark and do not count towards completion of the course', () => {
  const bare = routeState(steps, 'delivery', new Set());
  assert.equal(bare.states['4-new'], 'ahead');
  assert.equal(bare.states['4-legacy'], 'ahead');
  assert.equal(routeState(steps, 'delivery', new Set(['4-legacy'])).passedSeconds, 60);
});

await test('all preparation parts are regular unnumbered entries whose minutes follow their marks', () => {
  const preparation = steps.filter((step) => step.group === 'prep');
  assert.equal(preparation.length, 4);
  assert.ok(preparation.every((step) => step.number === '' && !step.required));
  const passed = routeState(steps, 'sdd', new Set(['0a']));
  assert.equal(passed.states['0a'], 'passed');
  assert.equal(passed.passedSeconds, 60);
  assert.equal(passed.leftSeconds, 540);
});

await test('minutes round up to a whole minute', () => {
  assert.equal(minutes(61), '≈ 2 мин');
  assert.equal(minutes(60), '≈ 1 мин');
  assert.equal(minutes(0), '≈ 0 мин');
});

await test('registry numbers remain stable when only part of the route is displayed', () => {
  const reordered = buildRoute(
    {
      ...courseNames,
      route: [
        ...['3-star', '0', 'delivery'].map((id) =>
          courseNames.route.find((step) => step.id === id)!,
        ),
      ],
    },
    {},
  );
  assert.deepEqual(
    reordered.map(({ id, number }) => [id, number]),
    [
      ['3-star', '5'],
      ['4-new', '6а'],
      ['4-legacy', '6б'],
      ['0', ''],
      ['delivery', '7'],
    ],
  );
  assert.equal(routeTotal(reordered), 7);
});
