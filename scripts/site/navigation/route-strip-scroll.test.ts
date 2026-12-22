import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LESSON_CHECKS,
  PROGRESS_KEY,
  READING_KEY,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import { memoryStorage, pageShowEvent, storageEvent } from './progress-test-support.ts';
import { mountFixture } from './route-strip-test-support.ts';

await test('map viewing follows only the nearest intersecting card, survives progress refresh and never writes progress', (t) => {
  const f = mountFixture(t, true);
  f.sticky(true);
  const observer = () =>
    f.intersections.filter((item) => item.targets.includes(f.cards[0]!)).at(-1)!;
  const notify = (entries: { target: object; isIntersecting: boolean }[]) =>
    observer().notify(entries.map((entry) => ({ ...entry, boundingClientRect: { top: 0 } })));
  const viewing = () =>
    f.dots.filter((dot) => dot.classList.contains('is-viewing')).map((dot) => dot.dataset.routeId);
  notify(f.cards.map((target) => ({ target, isIntersecting: true })));
  assert.deepEqual(viewing(), ['2']);
  assert.equal(f.dots[1]?.attributes.get('aria-label'), 'Шаг 2 — вы смотрите');
  assert.equal(f.status.href, 's2-review.html');
  assert.equal(f.status.textContent, 'Шаг\u00a02\u00a0· Проверяем и согласуем');
  f.fire('course-route:update');
  assert.deepEqual(viewing(), ['2']);
  assert.equal(f.status.href, 's2-review.html', 'refresh restores the viewed step link');
  assert.match(f.compact.innerHTML, /class="course-route__current" href="s2-review.html"/u);
  assert.match(f.compact.innerHTML, /aria-label="Вперёд: Шаг\u00a03/u);
  notify([{ target: f.cards[1]!, isIntersecting: false }]);
  assert.deepEqual(viewing(), ['1']);
  assert.equal(f.status.href, 's1-git.html');
  assert.equal(f.status.textContent, 'Шаг\u00a01\u00a0· Требования в Git');
  notify([{ target: f.cards[0]!, isIntersecting: false }]);
  assert.deepEqual(viewing(), []);
  assert.equal(f.status.href, 'p1-zachem.html', 'leaving the map restores the next unpassed step');
  for (const dot of f.dots)
    assert.equal(dot.attributes.get('aria-label'), `Шаг ${dot.dataset.routeId}`);
  f.root.clientHeight = 800;
  f.events.dispatchEvent(new Event('resize'));
  f.root.clientHeight = 700;
  f.events.dispatchEvent(new Event('resize'));
  assert.equal(f.frames.length, 1, 'resize events share one pending frame');
  assert.equal(observer().margin, '-450px 0px', 'the observer waits for the frame');
  f.flush();
  assert.equal(observer().margin, '-315px 0px');
  notify([{ target: f.cards[0]!, isIntersecting: true }]);
  assert.deepEqual(viewing(), ['1']);
  f.root.clientHeight = 600;
  f.fire('resize');
  assert.equal(observer().margin, '-270px 0px');
  assert.equal(f.writes(), 0);
});

await test('the intent map strip starts with i1 when no card is in view', (t) => {
  const f = mountFixture(t, true, 0, { course: 'intent' });
  f.fire('course-route:update');
  assert.equal(f.status.href, 'i1-effect.html');
  assert.equal(
    f.status.textContent,
    'Намерение и\u00a0план\u00a0· Шаг\u00a01\u00a0· Проблема и эффект',
  );
});

await test('the strip pulses the step the reader just left and keeps the load relay to one run', (t) => {
  const f = mountFixture(t, true);
  assert.ok(f.strip.classList.contains('is-live'), 'the load relay starts with the mounted strip');
  const observer = () =>
    f.intersections.filter((item) => item.targets.includes(f.cards[0]!)).at(-1)!;
  const notify = (entries: { target: object; isIntersecting: boolean }[]) =>
    observer().notify(entries.map((entry) => ({ ...entry, boundingClientRect: { top: 0 } })));
  const pulsed = () =>
    f.dots.filter((dot) => dot.classList.contains('is-new')).map((dot) => dot.dataset.routeId);
  notify([{ target: f.cards[0]!, isIntersecting: true }]);
  assert.deepEqual(pulsed(), [], 'the first card stays quiet until the reader moves on');
  notify([{ target: f.cards[1]!, isIntersecting: true }]);
  assert.deepEqual(pulsed(), ['1'], 'the step left behind is the only one that flashes');
  notify([
    { target: f.cards[1]!, isIntersecting: true },
    { target: f.cards[0]!, isIntersecting: false },
  ]);
  assert.deepEqual(pulsed(), ['1'], 'more intersection noise does not cut the flash short');
  notify([{ target: f.cards[1]!, isIntersecting: false }]);
  assert.deepEqual(pulsed(), [], 'the strip rests again once the reader leaves the map');
  notify([{ target: f.cards[0]!, isIntersecting: true }]);
  assert.deepEqual(pulsed(), [], 'going back flashes nothing');
  f.fire('course-route:update');
  assert.equal(f.redraws(), 0, 'a progress refresh does not replay the relay');
});

for (const onMap of [false, true])
  await test(`sentinel sticking survives progress refresh and measures the compact strip (map=${onMap})`, (t) => {
    const f = mountFixture(t, onMap, 0);
    assert.ok(f.root.classList.contains('has-course-route'));
    assert.equal(f.properties.get('--route-top'), '92px');
    assert.equal(f.properties.get('--route-height'), '54px');
    assert.equal(f.properties.get('--route-sticky-height'), '146px');
    f.scroll(40);
    assert.equal(
      f.properties.get('--route-top'),
      '0px',
      'strip stays at the top when the menu hides',
    );
    f.sticky(true);
    assert.ok(f.strip.classList.contains('is-stuck'));
    assert.equal(f.properties.get('--route-top'), '0px');
    f.strip.height = 38;
    f.resizeStrip();
    assert.equal(f.properties.get('--route-height'), '38px');
    assert.equal(
      f.properties.get('--route-sticky-height'),
      '38px',
      'anchor padding follows rendered compact height',
    );
    const mounted = f.nav.nextElementSibling;
    f.fire('course-route:update');
    assert.equal(f.nav.nextElementSibling, mounted, 'progress refresh preserves the mounted strip');
    assert.ok(f.strip.classList.contains('is-stuck'));
    assert.equal(f.properties.get('--route-top'), '0px');
    f.sticky(false);
    assert.equal(f.strip.classList.contains('is-stuck'), false);
    assert.equal(f.properties.get('--route-top'), '0px');
  });

await test('restored scroll hides the menu before the first scroll event and lets the reader reveal it', (t) => {
  const f = mountFixture(t, false, 120);
  assert.ok(f.nav.classList.contains('is-route-menu-hidden'));
  assert.equal(f.properties.get('--route-top'), '0px');
  f.sticky(true);
  f.scroll(112);
  assert.equal(f.nav.classList.contains('is-route-menu-hidden'), false);
  assert.ok(f.strip.classList.contains('is-stuck'));
  f.scroll(124);
  assert.ok(f.nav.classList.contains('is-route-menu-hidden'));
  f.nav.dispatchEvent(new Event('focusin'));
  assert.equal(f.nav.classList.contains('is-route-menu-hidden'), false);
});

await test('menu hides after accumulated downward movement and reveals on upward movement or focus', (t) => {
  const f = mountFixture(t);
  f.sticky(true);
  f.scroll(3);
  f.scroll(6);
  assert.ok(
    !f.nav.classList.contains('is-route-menu-hidden'),
    'small downward movements wait for the threshold',
  );
  f.scroll(9);
  assert.ok(
    f.nav.classList.contains('is-route-menu-hidden'),
    'small movements accumulate to hide the menu',
  );
  f.scroll(8);
  assert.ok(f.nav.classList.contains('is-route-menu-hidden'), 'no jitter on a 1px reversal');
  f.scroll(1);
  assert.ok(
    !f.nav.classList.contains('is-route-menu-hidden'),
    'accumulated upward movement reveals the menu',
  );
  assert.ok(f.strip.classList.contains('is-stuck'), 'revealed menu keeps the strip sticky');
  assert.equal(
    f.properties.get('--route-top'),
    '92px',
    'strip touches the revealed menu bottom without a gap',
  );
  assert.equal(f.properties.get('--route-sticky-height'), '146px', 'anchors clear both panels');
  f.scroll(60);
  assert.ok(f.nav.classList.contains('is-route-menu-hidden'));
  assert.equal(f.properties.get('--route-top'), '0px');
  assert.equal(f.properties.get('--route-sticky-height'), '54px');
  f.fire('click');
  f.scroll(30);
  assert.ok(f.nav.classList.contains('is-route-menu-hidden'), 'anchor jump keeps menu hidden');
  f.fire('wheel');
  f.scroll(20);
  assert.equal(f.nav.classList.contains('is-route-menu-hidden'), false);
  f.scroll(40);
  f.fire('hashchange');
  f.doc.activeElement = f.nav;
  f.nav.dispatchEvent(new Event('focusin'));
  f.flush();
  assert.equal(f.properties.get('--route-top'), '92px', 'focus without scrolling');
  assert.equal(f.properties.get('--route-sticky-height'), '146px');
  assert.ok(!f.nav.classList.contains('is-route-menu-hidden'), 'keyboard focus reveals the menu');
  f.scroll(80);
  assert.ok(!f.nav.classList.contains('is-route-menu-hidden'), 'focused menu remains reachable');
  f.fire('hashchange');
  assert.equal(f.nav.classList.contains('is-route-menu-hidden'), false);
  assert.equal(f.properties.get('--route-top'), '92px', 'focused menu still clears a hash target');
  f.doc.activeElement = f.strip;
  f.strip.dispatchEvent(new Event('focusin'));
  assert.equal(f.properties.get('--route-top'), '0px', 'focusing the strip hides the menu');
  assert.equal(f.properties.get('--route-sticky-height'), '54px');
  f.doc.activeElement = null;
  f.nav.dispatchEvent(new Event('focusin'));
  f.fire('hashchange');
  assert.equal(f.properties.get('--route-top'), '0px', 'hash jumps clear the menu immediately');
  assert.equal(f.properties.get('--route-sticky-height'), '54px');
});

await test('map route is bound to the start of the path: hidden above it, pinned once the title is reached, hidden again on return', (t) => {
  const f = mountFixture(t, true);
  assert.deepEqual(
    f.introduction.placedBefore,
    [f.sentinel],
    'the sentinel stands before #course-introduction-title',
  );
  assert.deepEqual(f.nav.placedBefore, [], 'the menu is not the trigger on the map');
  assert.ok(f.sentinel.className.includes('course-route-sentinel--map'));
  assert.equal(f.strip.hidden, true, 'no route panel from the top of the map');
  assert.equal(f.strip.classList.contains('is-stuck'), false);
  assert.equal(f.properties.get('--route-height'), '54px', 'hidden panel is measured');
  assert.equal(f.properties.get('--route-sticky-height'), '146px');
  assert.equal(
    f.properties.has('--site-nav-reserve'),
    false,
    'the map reserve stays CSS-owned so the appearing panel does not move the page',
  );
  const observer = f.intersections.find((item) => item.targets.includes(f.sentinel));
  assert.ok(observer);
  observer.notify([
    { target: f.sentinel, isIntersecting: false, boundingClientRect: { top: 800 } },
  ]);
  assert.equal(f.strip.hidden, true, 'a sentinel below the viewport is not a reached title');
  f.sticky(true);
  assert.equal(f.strip.hidden, false, 'the panel appears once the title is reached');
  assert.ok(f.strip.classList.contains('is-stuck'));
  f.fire('course-route:update');
  assert.equal(f.strip.hidden, false, 'progress refresh preserves visibility');
  f.strip.height = 38;
  f.resizeStrip();
  assert.equal(f.properties.get('--route-sticky-height'), '130px');
  f.sticky(false);
  assert.equal(f.strip.hidden, true, 'returning above the title hides the panel again');
  assert.equal(f.strip.classList.contains('is-stuck'), false);
  assert.equal(f.properties.get('--route-height'), '38px', 'hidden panel keeps its measure');
  f.fire('course-route:update');
  assert.equal(f.strip.hidden, true, 'progress refresh preserves the hidden state');
});

await test('a guide step keeps the panel pinned from the load: its sentinel stays before the menu', (t) => {
  const f = mountFixture(t, false);
  assert.deepEqual(f.nav.placedBefore, [f.sentinel]);
  assert.deepEqual(f.introduction.placedBefore, []);
  assert.equal(f.strip.hidden, false);
  assert.equal(f.properties.get('--site-nav-reserve'), '170px');
  f.sticky(true);
  assert.equal(f.strip.hidden, false);
  f.sticky(false);
  assert.equal(f.strip.hidden, false, 'a guide never hides the panel');
});

await test('the map without a course introduction falls back to the pinned panel', (t) => {
  const f = mountFixture(t, true, 0, { introduction: false });
  assert.equal(f.strip.hidden, false);
  assert.deepEqual(f.nav.placedBefore, [f.sentinel]);
  f.sticky(false);
  assert.equal(f.strip.hidden, false);
});

await test('the strip redraws only when the set of passed lessons changes', (t) => {
  const f = mountFixture(t, true);
  assert.equal(f.redraws(), 0);
  const checks = LESSON_CHECKS['1'] ?? [];
  const store = memoryStorage();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'localStorage', previous)
      : Reflect.deleteProperty(globalThis, 'localStorage'),
  );
  f.events.dispatchEvent(storageEvent(READING_KEY));
  f.events.dispatchEvent(storageEvent('foreign-key'));
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  f.events.dispatchEvent(pageShowEvent(false));
  assert.equal(f.redraws(), 0, 'an empty store leaves the passed set unchanged');
  assert.equal(f.strip.classList.contains('is-live'), true, 'the strip still plays its entrance');
  store.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, marks: { '1': [checks[0] ?? ''] } }));
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.redraws(), 0, 'a partially marked lesson does not redraw the strip');
  store.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, marks: { '1': checks } }));
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.redraws(), 1);
  assert.equal(f.strip.classList.contains('is-live'), false, 'a redraw does not play it again');
  store.setItem(
    PROGRESS_KEY,
    JSON.stringify({ version: 1, marks: { '1': [...checks], 'lesson-added-later': ['x'] } }),
  );
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.redraws(), 1, 'another write with the same passed set keeps the strip');
  f.events.dispatchEvent(storageEvent(null));
  assert.equal(f.redraws(), 1);
});

await test('the map CSS lifts the sentinel and keeps its reserve and veil off the hidden panel', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(
    new URL('../../../docs/pages/sdlc-development/course-motion.css', import.meta.url),
    'utf8',
  );
  assert.match(css, /\.course-route\[hidden\]\s*\{\s*display:\s*none/u, 'hidden beats flex');
  assert.match(css, /\.course-route-sentinel--map \{[^}]*position: relative;[^}]*translateY\(/u);
  assert.doesNotMatch(
    css,
    /html:has\(body\[data-stage\]\), html:has\(#course-map\) \{[^}]*--site-nav-reserve/u,
    'the map does not inherit the strip reserve',
  );
  assert.match(
    css,
    /:not\(:has\(\.course-route\[hidden\]\)\)::before/u,
    'no tall veil over the hidden panel',
  );
});
