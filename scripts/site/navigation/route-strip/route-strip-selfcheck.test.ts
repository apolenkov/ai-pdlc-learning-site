import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { renderFinale } from '../../../../docs/pages/sdlc-development/route-strip/finale.ts';
import {
  buildRoute,
  routeLabel,
} from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  allRequiredMarked,
  nextTargets,
  targetLabel,
} from '../../../../docs/pages/sdlc-development/route-strip/path.ts';

const steps = buildRoute(courseNames, {});
const main = steps.filter((step) => step.required).map((step) => step.id);
const intentSteps = buildRoute(courseNames, {}, 'intent');

await test('the route counts as fully marked with every required step, without preparation and without a branch', () => {
  assert.equal(allRequiredMarked(steps, new Set(main)), true);
  assert.equal(allRequiredMarked(steps, new Set([...main, '4-new'])), true);
  assert.equal(allRequiredMarked(steps, new Set(['4-new', '4-legacy'])), false);
  assert.equal(allRequiredMarked(steps, new Set(main.filter((id) => id !== '2'))), false);
  assert.equal(allRequiredMarked(steps, new Set(main.filter((id) => id !== 'observation'))), false);
});

await test('the finale lists every number, the film minutes and a link back to the stage map', () => {
  const html = renderFinale(steps, new Set(), { totalSeconds: 3192 });
  assert.match(html, /<section class="card card--wide route-finale"/u);
  // Nothing marked yet: the card names the route, it does not claim it is passed.
  assert.match(html, />Маршрут курса</u);
  assert.doesNotMatch(html, /Маршрут пройден/u);
  assert.match(html, /6 шагов и подготовка: ≈ 54 мин роликов от замысла до кода\./u);
  assert.doesNotMatch(html, /Линия маршрута|ветви без одобрения/u);
  const labels = [...html.matchAll(/<li class="[^"]*" title="[^"]*">([^<]+)<\/li>/gu)].map(
    (match) => match[1],
  );
  assert.deepEqual(labels, [
    'Зачем',
    'Git',
    'SDD',
    'Метарепозиторий',
    '1',
    '2',
    '3',
    '4',
    '5',
    '6а',
    '6б',
    'Разработка',
    'Разработка',
    'Проверка и выпуск',
    'Проверка и выпуск',
    'Проверка и выпуск',
  ]);
  assert.doesNotMatch(html, />П\d/u);
  assert.doesNotMatch(html, />Подготовка</u);
  assert.deepEqual(
    [...html.matchAll(/<li class="[^"]*" title="([^"]*)">/gu)].map((match) => match[1]),
    steps.map((step) => routeLabel(step)),
  );
  assert.match(html, /≈ 54 мин роликов/u);
  assert.match(html, /href="\.\.\/index\.html#sdlc">Карта этапов<\/a>/u);
  assert.doesNotMatch(html, /Все шаги отмечены/u);
});

await test('the finale promises no minutes of film while no film is on the pages', () => {
  const lead = (route: typeof steps): string | undefined =>
    /finale__lead">([^<]+)</u.exec(renderFinale(route, new Set(), { totalSeconds: 0 }))?.[1];
  assert.equal(lead(steps), '6 шагов и подготовка: от замысла до кода.');
  assert.equal(lead(intentSteps), '4 шага и подготовка: от проблемы до принятого замысла.');
});

await test('an incomplete finale names the remaining required lessons as links and does not praise the reader', () => {
  const done = new Set(main.filter((id) => id !== '3-star' && id !== 'testing'));
  const html = renderFinale(steps, done, { totalSeconds: 3192 });
  assert.match(html, /Осталось пройти:/u);
  assert.match(html, /href="s4-product\.html">Шаг\u00a05\u00a0· Контекст продукта<\/a>/u);
  assert.match(
    html,
    /href="t1-testing\.html">Проверка и выпуск\u00a0· Тестирование и доказательства<\/a>/u,
  );
  assert.doesNotMatch(html, /href="s4a-new\.html"/u);
  assert.doesNotMatch(html, /s4a-new\.html\/">/u);
  assert.doesNotMatch(html, /Все шаги отмечены|Маршрут пройден/u);
});

await test('the finale escapes step titles and numbers', () => {
  const odd = [{ ...steps[0]!, title: 'A "B" <i>', number: '<b>' }];
  const html = renderFinale(odd, new Set(), { totalSeconds: 60 });
  assert.match(html, /title="Шаг\u00a0&#60;b&#62;\u00a0· A &#34;B&#34; &#60;i&#62;"/u);
  assert.match(html, />&#60;b&#62;</u);
  assert.doesNotMatch(html, /<[ib]>/u);
});

await test('the finale says every step is marked only when it is', () => {
  const all = renderFinale(steps, new Set(main), { totalSeconds: 3192 });
  assert.match(all, /Все шаги отмечены/u);
  assert.match(all, />Маршрут пройден</u);
});

await test('the finale plays the success click only when asked, after the last lesson is marked', () => {
  assert.doesNotMatch(renderFinale(steps, new Set(), { totalSeconds: 3192 }), /is-celebrating/u);
  assert.match(
    renderFinale(steps, new Set(['observation']), { totalSeconds: 3192, celebrate: true }),
    /<section class="card card--wide route-finale is-celebrating"/u,
  );
});

await test('the intent finale offers step 1 of analysis and the check that this is Intent 1', () => {
  const html = renderFinale(intentSteps, new Set(), { totalSeconds: 1200 });
  assert.match(html, />Маршрут курса</u);
  assert.match(html, /4 шага и подготовка: ≈ 20 мин роликов от проблемы до принятого замысла\./u);
  assert.doesNotMatch(html, /от замысла до кода|Линия маршрута|ветви/u);
  assert.match(html, /href="s1-git\.html">Шаг\u00a01\u00a0· Требования в Git<\/a>/u);
  assert.equal(html.match(/class="route-finale__map"/gu)?.length, 1, 'one way on');
  assert.match(html, /Проверьте, тот ли это замысел 1:/u);
  assert.match(
    html,
    /href="examples\/credit-calculator-intents\/intents\/clear-calculation-result\.html"/u,
  );
  assert.match(html, /href="p1-zachem\.html#step-04"/u);
  assert.match(html, /intents\/clear-calculation-result\.md/u);
  const complete = renderFinale(
    intentSteps,
    new Set(intentSteps.filter((step) => step.required).map((step) => step.id)),
    { totalSeconds: 1200 },
  );
  assert.match(complete, />Маршрут пройден</u);
  assert.doesNotMatch(complete, /Осталось пройти:/u);
});

await test('the finale ending links have the same addresses and labels as the route path', () => {
  for (const [pathSteps, stageId] of [
    [steps, 'observation'],
    [intentSteps, 'i4'],
  ] as const) {
    const html = renderFinale(pathSteps, new Set(), { totalSeconds: 1200, stageId });
    const links = [
      ...html.matchAll(/<a class="route-finale__map" href="([^"]+)">([^<]+)<\/a>/gu),
    ].map(([, href, label]) => [href, label]);
    assert.deepEqual(
      links,
      nextTargets(pathSteps, stageId).map((target) => [target.href, targetLabel(target, false)]),
      stageId,
    );
  }
});
