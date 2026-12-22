import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { gearsSvg } from '../../../docs/pages/sdlc-development/route-strip/gears.ts';
import { buildRoute, routeState } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { renderStrip } from '../../../docs/pages/sdlc-development/route-strip/strip.ts';

const steps = buildRoute(courseNames, { '0': 404.3, '1': 281.7, '2': 274.3 });
const at = (id: string | null, done: string[] = []) =>
  renderStrip(steps, routeState(steps, id, new Set(done)), id);

await test('on a guide the strip names the groups in words, links every step and marks only the current one', () => {
  const html = at('2');
  assert.match(html, /^<nav class="course-route" aria-label="Маршрут курса"/u);
  for (const word of ['Подготовка', 'Практика', 'Разработка', 'Проверка и выпуск'])
    assert.ok(html.includes(word), word);
  const links = [...html.matchAll(/<a class="course-route__dot[^"]*" href="([^"]+)"/gu)].map(
    (m) => m[1],
  );
  assert.deepEqual(
    links,
    steps.map((step) => step.href),
  );
  assert.deepEqual(
    [...html.matchAll(/style="--i:(\d+)"/gu)].map((m) => Number(m[1])),
    steps.map((_, i) => i),
    'every node carries its relay index',
  );
  assert.equal(html.match(/aria-current="step"/gu)?.length, 1);
  assert.match(
    html,
    /course-route__status-group[^>]*>Практика · <\/span>Шаг\u00a02\u00a0· Проверяем и согласуем/u,
  );
  assert.doesNotMatch(html, /П[1-3]|С[1-4]|Д1/u, 'route codes are not reader-facing labels');
  for (const letter of ['а', 'б'])
    assert.ok(html.includes(`>6<span class="course-route__suffix">${letter}</span>`));
  const dots = [...html.matchAll(/<a class="course-route__dot"[^>]*>/gu)];
  assert.equal(dots.length, steps.length);
  for (const [dot] of dots) {
    const title = dot.match(/ title="([^"]+)"/u)?.[1];
    assert.match(title ?? '', /^(Подготовка|Практика|Разработка|Проверка и выпуск)[\s\S]*·/u);
    assert.ok(dot.includes(`aria-label="${title}"`));
  }
  assert.match(
    html,
    /<span class="course-route__passed">пройдено ≈ \d+ мин · <\/span>осталось ≈ \d+ мин роликов/u,
    'the passed part can be dropped on narrow desktops',
  );
  assert.match(html, /вы смотрите/u);
  assert.match(
    at('4-legacy'),
    /data-route-id="4-new" class="[^"]*is-traversed/u,
    'the line reaches the second branch without marking its sibling passed',
  );
  assert.equal([...html.matchAll(/class="course-route__icon /gu)].length, 4);
  assert.doesNotMatch(html, /course-route__bar/u, 'steps show progress');
});

await test('a lesson name is plain text for the strip, not markup', () => {
  const named = steps.map((step) => (step.id === '2' ? { ...step, title: 'A < B & "C"' } : step));
  const render = (id: string | null, done: string[] = []) =>
    renderStrip(named, routeState(named, id, new Set(done)), id);
  for (const html of [render('2'), render(null, ['0', '1'])]) {
    assert.doesNotMatch(html, /A < B/u);
    assert.match(html, /A &lt; B &amp; &quot;C&quot;<\/(?:strong|a|span)>/u);
  }
});

await test('on the map nothing is current and the strip invites to start with preparation', () => {
  const html = at(null);
  assert.doesNotMatch(html, /aria-current/u);
  assert.match(html, /Начните: Подготовка\u00a0· Зачем меняем процесс/u);
  assert.match(html, /≈ \d+ мин роликов/u);
});

await test('on the intent map the strip starts with i1, not shared preparation', () => {
  const intent = buildRoute(courseNames, {}, 'intent');
  const html = renderStrip(intent, routeState(intent, null, new Set()), null);
  assert.doesNotMatch(html, /aria-current/u);
  assert.match(
    html,
    /<strong><a href="i1-effect\.html">Начните: Намерение и\u00a0план\u00a0· Шаг\u00a01\u00a0· Проблема и эффект<\/a><\/strong>/u,
  );
  assert.match(html, /course-route__edge--prev" href="p4-metarepository\.html"/u);
  assert.match(html, /course-route__edge--next" href="i2-bounds\.html"/u);
  assert.match(html, /class="course-route__current" href="i1-effect\.html"/u);
});

await test('on the intent course the strip group links lead to the intent course map', () => {
  const intent = buildRoute(courseNames, {}, 'intent');
  for (const currentId of [null, 'i1', 'i4']) {
    const html = renderStrip(intent, routeState(intent, currentId, new Set()), currentId);
    assert.equal(
      [...html.matchAll(/class="course-route__word" href="intent\.html#course-map"/gu)].length,
      2,
    );
    assert.doesNotMatch(html, /index\.html#course-map/u);
  }
  const analysis = at('1');
  assert.equal(
    [...analysis.matchAll(/class="course-route__word" href="index\.html#course-map"/gu)].length,
    4,
  );
  assert.doesNotMatch(analysis, /intent\.html#course-map/u);
});

await test('no step renders as NaN or undefined, even without film minutes', () => {
  const bare = buildRoute(courseNames, {});
  for (const id of [null, '0', '4-legacy', 'delivery']) {
    const html = renderStrip(bare, routeState(bare, id, new Set()), id);
    assert.doesNotMatch(html, /NaN|undefined|null/u, String(id));
  }
});

await test('gears stay a small inline svg drawn at its natural 34x22 box', () => {
  const svg = gearsSvg();
  assert.match(svg, /^<svg[^>]+viewBox="0 0 34 22" width="34" height="22"[^>]+aria-hidden="true"/u);
  assert.ok(svg.length < 2048, `${svg.length} bytes`);
});

await test('on the map with marks the strip offers to continue from the first step not passed', () => {
  const html = at(null, ['0', '0a']);
  assert.doesNotMatch(html, /Начните: Подготовка\u00a0· Зачем меняем процесс/u);
  assert.match(html, /<a href="p3-sdd\.html">Продолжить: Подготовка\u00a0· SDD и OpenSpec<\/a>/u);
  assert.match(html, /пройдено ≈ \d+ мин · <\/span>осталось ≈ \d+ мин роликов/u);
});

await test('preparation has unnumbered dots and one preparation label in its status', () => {
  const html = at('0a');
  const preparation = html.match(/<ol class="course-route__steps">([^]*?)<\/ol>/u)?.[1] ?? '';
  assert.equal((preparation.match(/course-route__dot/g) ?? []).length, 4);
  assert.doesNotMatch(preparation, /course-route__number|Шаг|справка, по желанию|is-optional/u);
  assert.equal(
    new Set([...preparation.matchAll(/<svg[^]*?<\/svg>/gu)].map(([svg]) => svg)).size,
    4,
  );
  assert.equal(
    preparation.match(/<svg viewBox="0 0 24 24" width="22" height="22"/gu)?.length,
    4,
    'preparation icons are 22 px inside the 36 px nodes',
  );
  assert.match(preparation, /data-title="Подготовка 2 · Markdown, Git, GitLab"/u);
  assert.match(
    html,
    /<strong title="Подготовка\u00a0· Markdown, Git, GitLab">Подготовка\u00a0· Markdown, Git, GitLab<\/strong>/u,
  );
  assert.doesNotMatch(html, /Подготовка · <\/span>Подготовка|Шаг\s*·/u);
});

await test('only the current step carries the current mark, a branch sibling included', () => {
  for (const [current, branch] of [
    ['3', '4-new'],
    ['4-new', '4-legacy'],
  ] as const) {
    const html = at(current);
    assert.equal((html.match(/aria-current="step"/gu) ?? []).length, 1);
    assert.equal((html.match(/class="course-route__step is-current/gu) ?? []).length, 1);
    assert.match(
      html,
      new RegExp(`data-route-id="${current}" class="course-route__step is-current`, 'u'),
    );
    assert.match(
      html,
      new RegExp(`data-route-id="${branch}" class="course-route__step is-ahead`, 'u'),
    );
  }
});

await test('hovering a step that is not current never draws the current ring', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(
    new URL('../../../docs/pages/sdlc-development/course-motion.css', import.meta.url),
    'utf8',
  );
  const hover = [...css.matchAll(/([^{}]*\.course-route__dot:hover[^{}]*)\{([^}]*)\}/gu)].filter(
    ([, selector]) => !selector!.includes('::after'),
  );
  assert.ok(hover.length > 0, 'the strip dot has a hover rule');
  for (const [, selector, body] of hover) {
    // A hovered branch must remain distinct from the current step.
    assert.doesNotMatch(body!, /border-color:\s*var\(--route-green\)/u, selector);
    assert.doesNotMatch(body!, /box-shadow/u, selector);
  }
});

await test('mobile route names the current step and links its actual neighbours, including ends and branches', () => {
  for (const [id, current, previous, next] of [
    ['2', 's2-review.html', 's1-git.html', 's3-openspec.html'],
    ['0', 'p1-zachem.html', null, 'p2-git.html'],
    ['4-legacy', 's4b-legacy.html', 's4-product.html', 'a1-architecture.html'],
    ['delivery', 'd1-delivery.html', 'a1-architecture.html', 't1-testing.html'],
    ['testing', 't1-testing.html', 'd1-delivery.html', 'r1-release.html'],
    ['release', 'r1-release.html', 't1-testing.html', 'o1-observation.html'],
    ['observation', 'o1-observation.html', 'r1-release.html', null],
  ]) {
    const compact = at(id!).split('<div class="course-route__compact">')[1]!;
    assert.ok(compact, 'a narrow viewport has a route control');
    assert.ok(compact.includes(`href="${current}"`));
    assert.doesNotMatch(compact, /из \d/u);
    assert.match(
      compact,
      id === '0' || id === 'testing' || id === 'release' || id === 'observation'
        ? /course-route__prep[^]*?<svg/u
        : /course-route__number/u,
    );
    if (id === '0') assert.match(compact, /Подготовка\u00a0· Зачем меняем процесс/u);
    const arrows = [...compact.matchAll(/class="course-route__arrow" href="([^"]+)"/gu)].map(
      (m) => m[1],
    );
    assert.deepEqual(arrows, [previous, next].filter(Boolean));
    assert.equal(
      (compact.match(/role="link" aria-disabled="true"/gu) ?? []).length,
      previous && next ? 0 : 1,
    );
  }
});

await test('on the intent map the strip continues the intent course, whatever the preparation progress', () => {
  const intent = buildRoute(courseNames, { '0': 404.3 }, 'intent');
  const prep = intent.filter((step) => step.course !== 'intent').map((step) => step.id);
  const view = (done: string[]) =>
    renderStrip(intent, routeState(intent, null, new Set(done)), null);
  assert.match(view(prep.slice(0, 1)), /<strong><a href="i1-effect\.html">Начните: /u);
  assert.match(view(prep), /<strong><a href="i1-effect\.html">Начните: /u);
  assert.match(view(['i1']), /<strong><a href="i2-bounds\.html">Продолжить: /u);
  assert.match(view([...prep, 'i1', 'i2']), /<strong><a href="i3-plan\.html">Продолжить: /u);
});
