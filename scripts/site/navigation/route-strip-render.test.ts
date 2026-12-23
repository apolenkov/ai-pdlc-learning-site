import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { buildRoute, routeState } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { renderStrip } from '../../../docs/pages/sdlc-development/route-strip/strip.ts';

const steps = buildRoute(courseNames, { '0': 404.3, '1': 281.7, '2': 274.3 });
const at = (id: string | null, done: string[] = []) =>
  renderStrip(steps, routeState(steps, id, new Set(done)), id);

await test('a lesson strip names the groups in words, links every step and marks only the current one', () => {
  const html = at('2');
  assert.match(html, /^<nav class="course-route" aria-label="Маршрут курса"/u);
  for (const word of ['Подготовка', 'Практика', 'Разработка', 'Проверка и выпуск'])
    assert.ok(html.includes(`<span class="course-route__word">${word}</span>`), word);
  const links = [...html.matchAll(/<a class="course-route__dot" href="([^"]+)"/gu)].map(
    (m) => m[1],
  );
  assert.deepEqual(
    links,
    steps.map((step) => step.href),
  );
  assert.equal(html.match(/aria-current="step"/gu)?.length, 1);
  assert.match(
    html,
    /<a class="course-route__dot" href="s2-review\.html"[^>]*aria-current="step"/u,
  );
  assert.match(
    html,
    /<strong title="Шаг\u00a02\u00a0· Проверяем и согласуем">Шаг\u00a02\u00a0· Проверяем и согласуем<\/strong>/u,
  );
  assert.match(html, /<span class="course-route__completed">0 из 4 пройдено<\/span>/u);
  assert.match(
    html,
    /<button class="btn btn--s course-route__toc" type="button" popovertarget="step-toc">/u,
  );
  assert.match(html, /course-route__toc-label">Содержание<\/span>/u);
  assert.match(
    html,
    /course-route__edge--prev" href="s1-git\.html" aria-label="Назад: Шаг\u00a01/u,
  );
  assert.match(
    html,
    /course-route__edge--next" href="s3-openspec\.html" aria-label="Вперёд: Шаг\u00a03/u,
  );
  assert.doesNotMatch(
    html,
    /course-route__word" href=/u,
    'the strip has no second link to the map',
  );
  assert.match(
    html,
    /class="course-route__title"[^]*course-route__edge--prev/u,
    'Tab meets the step name before the Back arrow, as a phone screen shows them',
  );
  assert.doesNotMatch(html, /Начните:|Продолжить:/u, 'the strip no longer continues a map route');
});

await test('a group is complete only when all its required lessons are marked, and all of preparation for the prep group', () => {
  const completed = (done: string[]): string => {
    const html = at('2', done);
    return /<span class="course-route__completed">([^<]+)<\/span>/u.exec(html)?.[1] ?? '';
  };
  assert.equal(completed([]), '0 из 4 пройдено');
  assert.equal(completed(['0', '0a', 'sdd']), '0 из 4 пройдено');
  assert.equal(completed(['0', '0a', 'sdd', 'metarepo']), '1 из 4 пройдено');
  assert.equal(completed(['1', '2', '3', '4-team', '3-star']), '1 из 4 пройдено');
  assert.equal(
    completed(['1', '2', '3', '4-team', '3-star', '4-new', '4-legacy']),
    '1 из 4 пройдено',
  );
  assert.equal(completed(['architecture', 'delivery']), '1 из 4 пройдено');
  assert.equal(completed(['testing', 'release', 'observation']), '1 из 4 пройдено');
  assert.equal(completed(steps.map((step) => step.id)), '4 из 4 пройдено');
});

await test('the intent course counts its four steps and the shared preparation as two groups', () => {
  const intent = buildRoute(courseNames, {}, 'intent');
  const done = new Set(intent.filter((step) => step.course === 'intent').map((step) => step.id));
  const html = renderStrip(intent, routeState(intent, 'i1', done), 'i1');
  assert.match(html, /<span class="course-route__completed">1 из 2 пройдено<\/span>/u);
});

await test('a lesson name is plain text for the strip, not markup', () => {
  const named = steps.map((step) => (step.id === '2' ? { ...step, title: 'A < B & "C"' } : step));
  const render = (id: string | null, done: string[] = []) =>
    renderStrip(named, routeState(named, id, new Set(done)), id);
  for (const html of [render('2'), render('1', ['2'])]) {
    assert.doesNotMatch(html, /A < B/u);
    assert.match(html, /A &lt; B &amp; &quot;C&quot;[^<]*<\/span>/u);
  }
});

await test('only a completed self-check adds a check mark and a spoken description to the route sign', () => {
  const saved = new Set(['0a', '2', '3']);
  const strip = at('2', [...saved]);
  const dots = [...strip.matchAll(/<li data-route-id="([^"]+)"[^>]*>(.*?)<\/li>/gu)];
  assert.equal(dots.length, steps.length);
  for (const [, id, dot] of dots) {
    assert.ok(id && dot);
    const checked = saved.has(id);
    assert.equal(dot.includes('data-selfchecked'), checked, id);
    assert.equal(/aria-label="[^"]*самопроверка пройдена"/u.test(dot), checked, id);
  }
  assert.match(strip.split('class="course-route__sign"')[1] ?? '', /data-selfchecked/u);
  assert.doesNotMatch(
    renderStrip(steps, routeState(steps, '2', new Set()), '2'),
    /data-selfchecked/u,
  );
});

await test('no step renders as NaN or undefined, even without film minutes', () => {
  const bare = buildRoute(courseNames, {});
  for (const id of ['0', '4-legacy', 'delivery']) {
    const html = renderStrip(bare, routeState(bare, id, new Set()), id);
    assert.doesNotMatch(html, /NaN|undefined|null/u, id);
  }
  assert.equal(renderStrip(bare, routeState(bare, null, new Set()), null), '');
});

await test('preparation has unnumbered signs and one current sign in the title row', () => {
  const html = at('0a');
  const preparation = /<ol class="course-route__steps">([^]*?)<\/ol>/u.exec(html)?.[1] ?? '';
  assert.equal((preparation.match(/course-route__dot/g) ?? []).length, 4);
  assert.doesNotMatch(preparation, /course-route__number|Шаг|справка, по желанию|is-optional/u);
  assert.equal(
    new Set([...preparation.matchAll(/<svg[^]*?<\/svg>/gu)].map(([svg]) => svg)).size,
    4,
  );
  assert.match(preparation, /aria-label="Подготовка 2 · Markdown, Git, GitLab — вы смотрите"/u);
  assert.match(
    html,
    /<span class="course-route__title-text" tabindex="0">Подготовка\u00a0· Markdown, Git, GitLab<\/span>/u,
  );
  assert.doesNotMatch(html, /Подготовка · <\/span>Подготовка|Шаг\s*·/u);
});

await test('the current sign and both arrows follow the path, including branches and the course map at the end', () => {
  for (const [id, previous, next] of [
    ['0', null, 'p2-git.html'],
    ['2', 's1-git.html', 's3-openspec.html'],
    ['3-star', 's4-team.html', 'a1-architecture.html'],
    ['4-legacy', 's4-product.html', 'a1-architecture.html'],
    ['delivery', 'a1-architecture.html', 't1-testing.html'],
    ['observation', 'r1-release.html', 'index.html#course-map'],
  ] as const) {
    const html = at(id);
    assert.match(html, new RegExp(`class="course-route__sign"[^>]*>`, 'u'));
    const arrows = [
      ...html.matchAll(
        /class="course-route__edge course-route__edge--(?:prev|next)" href="([^"]+)"/gu,
      ),
    ].map((m) => m[1]);
    assert.deepEqual(arrows, [previous, next].filter(Boolean), id);
    assert.equal(
      (
        html.match(
          /class="course-route__edge course-route__edge--(?:prev|next)" role="link" aria-disabled="true"/gu,
        ) ?? []
      ).length,
      arrows.length === 1 ? 1 : 0,
      id,
    );
  }
});

await test('the intent course uses its own steps and neighbours and leads to the analysis preparation after i4', () => {
  const intent = buildRoute(courseNames, {}, 'intent');
  const html = renderStrip(intent, routeState(intent, 'i1', new Set()), 'i1');
  assert.match(html, /course-route__edge--prev" href="p4-metarepository\.html"/u);
  assert.match(html, /course-route__edge--next" href="i2-bounds\.html"/u);
  assert.match(html, /aria-current="step"/u);
  assert.doesNotMatch(html, /class="course-route__word" href=/u);
  const last = renderStrip(intent, routeState(intent, 'i4', new Set()), 'i4');
  assert.match(last, /course-route__edge--prev" href="i3-plan\.html"/u);
  assert.match(last, /course-route__edge--next" href="p1-zachem\.html"/u);
});
