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

await test('the rule strip mounts on a lesson, keeps the Contents button with its list and drops it elsewhere', (t) => {
  const f = mountFixture(t, false, { toc: true, prerender: false });
  assert.ok(f.strip !== null);
  assert.equal(f.tocVisible(), true);
  assert.equal(f.completed.textContent, '1 из 4 пройдено');
  const noToc = mountFixture(t, false, { toc: false, prerender: false });
  assert.equal(noToc.tocVisible(), false);
  const map = mountFixture(t, true, { toc: false, prerender: false });
  assert.equal(map.nav.nextElementSibling, null, 'the course map has no route strip');
});

await test('the strip redraws only when the set of passed lessons changes and never writes progress', (t) => {
  const f = mountFixture(t, false, { toc: true });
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
  store.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, marks: { '1': [checks[0] ?? ''] } }));
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.redraws(), 0, 'a partially marked lesson does not redraw the strip');
  store.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, marks: { '1': checks } }));
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.redraws(), 1);
  store.setItem(
    PROGRESS_KEY,
    JSON.stringify({ version: 1, marks: { '1': [...checks], 'lesson-added-later': ['x'] } }),
  );
  f.events.dispatchEvent(storageEvent(PROGRESS_KEY));
  assert.equal(f.redraws(), 1, 'another write with the same passed set keeps the strip');
  f.events.dispatchEvent(storageEvent(null));
  assert.equal(f.redraws(), 1);
  assert.equal(f.writes(), 0);
});

await test('a redraw keeps the Contents button only while the page has the list', (t) => {
  const checks = LESSON_CHECKS['1'] ?? [];
  const f = mountFixture(t, false, { toc: true });
  const f2 = mountFixture(t, false, {
    toc: true,
    storage: memoryStorage({
      [PROGRESS_KEY]: JSON.stringify({ version: 1, marks: { '1': checks } }),
    }),
  });
  assert.equal(f2.redraws(), 1);
  assert.equal(f2.tocVisible(), true);
  f.fire('course-route:update');
  assert.equal(f.writes(), 0);
});
