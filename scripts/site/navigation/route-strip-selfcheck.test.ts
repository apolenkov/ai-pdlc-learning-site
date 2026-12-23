import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  allMarked,
  renderFinale,
} from '../../../docs/pages/sdlc-development/route-strip/finale.ts';
import { buildRoute, routeLabel } from '../../../docs/pages/sdlc-development/route-strip/model.ts';

const steps = buildRoute(courseNames, {});
const main = steps.filter((step) => step.required).map((step) => step.id);
const intentSteps = buildRoute(courseNames, {}, 'intent');

await test('the route counts as fully marked with every required step, without preparation and without a branch', () => {
  assert.equal(allMarked(steps, new Set(main)), true);
  assert.equal(allMarked(steps, new Set([...main, '4-new'])), true);
  assert.equal(allMarked(steps, new Set(['4-new', '4-legacy'])), false);
  assert.equal(allMarked(steps, new Set(main.filter((id) => id !== '2'))), false);
  assert.equal(allMarked(steps, new Set(main.filter((id) => id !== 'observation'))), false);
});

await test('the finale lists every number, the film minutes and a link back to the map', () => {
  const html = renderFinale(steps, new Set(), 3192);
  assert.match(html, /<section class="card card--wide route-finale"/u);
  // Nothing marked yet: the card names the route, it does not claim it is passed.
  assert.match(html, />Маршрут курса</u);
  assert.doesNotMatch(html, /Маршрут пройден/u);
  assert.match(html, /ветви без одобрения/u);
  assert.match(html, /7 шагов и подготовка/u);
  const labels = [...html.matchAll(/<li class="[^"]*" title="[^"]*">([^<]+)<\/li>/gu)].map(
    (match) => match[1],
  );
  assert.deepEqual(labels, [
    'Зачем',
    'Git',
    'SDD',
    'Мета-репозиторий',
    '1',
    '2',
    '3',
    '4',
    '5',
    '6а',
    '6б',
    'Разработка',
    '7',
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
  assert.match(html, /href="index\.html#course-map"/u);
  assert.doesNotMatch(html, /Все шаги отмечены/u);
});

await test('an incomplete finale names the remaining required lessons as links and does not praise the reader', () => {
  const done = new Set(main.filter((id) => id !== '3-star' && id !== 'testing'));
  const html = renderFinale(steps, done, 3192);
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
  const html = renderFinale(odd, new Set(), 60);
  assert.match(html, /title="Шаг\u00a0&#60;b&#62;\u00a0· A &#34;B&#34; &#60;i&#62;"/u);
  assert.match(html, />&#60;b&#62;</u);
  assert.doesNotMatch(html, /<[ib]>/u);
});

await test('the finale says every step is marked only when it is', () => {
  const all = renderFinale(steps, new Set(main), 3192);
  assert.match(all, /Все шаги отмечены/u);
  assert.match(all, />Маршрут пройден</u);
});

await test('the finale plays the success click only when asked, after the last lesson is marked', () => {
  assert.doesNotMatch(renderFinale(steps, new Set(), 3192), /is-celebrating/u);
  assert.match(
    renderFinale(steps, new Set(['observation']), 3192, true),
    /<section class="card card--wide route-finale is-celebrating"/u,
  );
});

await test('the intent finale offers both ways on and the check that this is Intent 1', () => {
  const html = renderFinale(intentSteps, new Set(), 1200);
  assert.match(html, />Маршрут курса</u);
  assert.match(html, /href="p1-zachem\.html">Подготовка к анализу<\/a>/u);
  assert.match(html, /href="s1-git\.html">У меня есть замысел 1 — перейти к шагу 1<\/a>/u);
  assert.match(html, /Проверьте, тот ли это замысел:/u);
  assert.match(
    html,
    /href="examples\/credit-calculator-intents\/intents\/clear-calculation-result\.html"/u,
  );
  assert.match(html, /href="p1-zachem\.html#step-04"/u);
  assert.match(html, /intents\/clear-calculation-result\.md/u);
  const complete = renderFinale(
    intentSteps,
    new Set(intentSteps.filter((step) => step.required).map((step) => step.id)),
    1200,
  );
  assert.match(complete, />Маршрут пройден</u);
  assert.doesNotMatch(complete, /Осталось пройти:/u);
});
