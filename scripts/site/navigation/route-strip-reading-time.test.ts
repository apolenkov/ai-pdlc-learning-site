import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import {
  addSeconds,
  READING_KEY,
  renderReading,
  countReading,
} from '../../../docs/pages/sdlc-development/route-strip/reading-time.ts';
import {
  loadReading,
  memoryStorage,
  type StorageArea,
} from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';
import { STEPS } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';

const memory = (initial: Record<string, string> = {}): StorageArea => memoryStorage(initial);
const times = (store: StorageArea | null): Record<string, number> =>
  loadReading(store).value.seconds;
const storageEvent = (key: string | null): Event => {
  const event = new Event('storage');
  Object.defineProperty(event, 'key', { value: key });
  return event;
};

await test('reading time adds up per stage and survives a broken or hostile store', () => {
  const store = memory();
  const first = addSeconds(store, 'delivery', 90);
  assert.equal(first.ok, true);
  assert.deepEqual(first.value, { delivery: 90 });
  const second = addSeconds(store, 'delivery', 30);
  assert.equal(second.ok, true);
  assert.deepEqual(second.value, { delivery: 120 });
  const zero = addSeconds(store, 'delivery', 0);
  assert.equal(zero.ok, true);
  assert.deepEqual(zero.value, { delivery: 120 });
  assert.deepEqual(times(memory({ [READING_KEY]: '{bad' })), {});
  assert.deepEqual(times(memory({ [READING_KEY]: '[1]' })), {});
  assert.deepEqual(
    times(
      memory({
        [READING_KEY]: '{"version":1,"seconds":{"delivery":-5,"release":"x","0":60}}',
      }),
    ),
    { '0': 60 },
  );
  assert.deepEqual(
    times(memory({ [READING_KEY]: '{"version":1,"seconds":{"0":3600,"1":null}}' })),
    { '0': 3600 },
  );
  assert.deepEqual(times(null), {});
  const throwing: StorageArea = {
    length: 0,
    key: () => null,
    getItem: () => '{}',
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => undefined,
  };
  const blocked = addSeconds(throwing, 'delivery', 10);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'blocked');
  assert.deepEqual(blocked.value, { delivery: 10 });
  assert.deepEqual(addSeconds(null, 'delivery', 10).value, { delivery: 10 });
});

await test('two tabs add time to the just-read value and merge by sum without overwriting', () => {
  const store = memory();
  addSeconds(store, 'delivery', 90);
  addSeconds(store, 'release', 30);
  assert.deepEqual(times(store), { delivery: 90, release: 30 });
  const tabA = addSeconds(store, 'delivery', 15);
  const tabB = addSeconds(store, 'delivery', 5);
  assert.deepEqual(tabA.value, { delivery: 105, release: 30 });
  assert.deepEqual(tabB.value, { delivery: 110, release: 30 });
  assert.equal(
    store.getItem(READING_KEY),
    JSON.stringify({ version: 1, seconds: { delivery: 110, release: 30 } }),
  );
});

await test('an unseen lesson keeps its stored seconds through a later write', () => {
  const store = memory({
    [READING_KEY]: JSON.stringify({
      version: 1,
      seconds: { 'lesson-added-later': 600, '0': 30 },
    }),
  });
  const result = addSeconds(store, '2', 15);
  assert.equal(result.ok, true);
  assert.equal(result.value['lesson-added-later'], 600);
  assert.equal(
    store.getItem(READING_KEY),
    JSON.stringify({ version: 1, seconds: { 'lesson-added-later': 600, '0': 30, '2': 15 } }),
  );
});

await test('the note shows this step and the route total, counting only route steps', () => {
  const [first, second] = STEPS;
  const text = renderReading({ [first!.id]: 61, [second!.id]: 120, gone: 6000 }, first!.id);
  assert.match(
    text,
    /На этом шаге вы провели ≈\u00a01\u00a0мин, на всём маршруте — ≈\u00a03\u00a0мин\./u,
  );
  assert.match(text, /только в этом браузере и никуда не отправляется/u);
  assert.match(
    renderReading({}, first!.id),
    /провели меньше минуты, на всём маршруте — меньше минуты/u,
  );
});

await test('counting takes only visible time, never twice, and caps a sleep gap at two ticks', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  const stage = STEPS[0]!.id;
  const store = memory();
  const seconds = (): number => times(store)[stage] ?? 0;
  let clock = 1_000_000;
  const view = new EventTarget();
  const state: { visibilityState: DocumentVisibilityState; defaultView: EventTarget } = {
    visibilityState: 'visible',
    defaultView: view,
  };
  const page = Object.assign(new EventTarget(), state);
  const note: { textContent: string | null } = { textContent: '' };
  const show = (next: DocumentVisibilityState): void => {
    page.visibilityState = next;
    page.dispatchEvent(new Event('visibilitychange'));
  };

  countReading(page, stage, note, () => clock, store);
  assert.match(note.textContent ?? '', /меньше минуты/u);

  clock += 10_000;
  show('hidden');
  assert.equal(seconds(), 10);
  view.dispatchEvent(new Event('pagehide'));
  clock += 60_000;
  mock.timers.tick(15_000);
  assert.equal(seconds(), 10, 'hidden time and a pagehide after hidden add nothing');

  show('visible');
  clock += 5 * 60_000;
  mock.timers.tick(15_000);
  assert.equal(seconds(), 40, 'a five-minute gap between ticks counts as two ticks');
  view.dispatchEvent(new Event('pagehide'));
  assert.equal(seconds(), 40, 'a flush at the same moment adds nothing');
  mock.timers.reset();
});

await test('a blocked reading store shows the reader message near the note and keeps memory time', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  const stage = STEPS[0]!.id;
  const view = new EventTarget();
  const state: { visibilityState: DocumentVisibilityState; defaultView: EventTarget } = {
    visibilityState: 'visible',
    defaultView: view,
  };
  const page = Object.assign(new EventTarget(), state);
  const note: { textContent: string | null } = { textContent: '' };
  const notice: { textContent: string | null; hidden?: boolean | string } = {
    textContent: null,
    hidden: true,
  };
  let clock = 1_000_000;
  const quotaStore: StorageArea = {
    length: 0,
    key: () => null,
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
    removeItem: () => undefined,
  };
  countReading(page, stage, note, () => clock, quotaStore, notice);
  assert.equal(notice.hidden, true);
  clock += 30_000;
  mock.timers.tick(15_000);
  assert.equal(notice.hidden, false);
  assert.ok(notice.textContent && notice.textContent.length > 10);
  clock += 30_000;
  mock.timers.tick(15_000);
  assert.match(note.textContent ?? '', /≈\u00a01\u00a0мин/u);
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  mock.timers.tick(15_000);
  assert.match(note.textContent ?? '', /≈\u00a01\u00a0мин/u);
  assert.equal(notice.hidden, false);
  mock.timers.reset();
});

await test('hiding the tab keeps memory-only time when storage is closed', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  const stage = STEPS[0]!.id;
  let clock = 1_000_000;
  const state: { visibilityState: DocumentVisibilityState; defaultView: EventTarget } = {
    visibilityState: 'visible',
    defaultView: new EventTarget(),
  };
  const page = Object.assign(new EventTarget(), state);
  const note: { textContent: string | null } = { textContent: '' };
  const notice: { textContent: string | null; hidden?: boolean | string } = {
    textContent: null,
    hidden: true,
  };
  countReading(page, stage, note, () => clock, null, notice);
  for (let tick = 0; tick < 20; tick += 1) {
    clock += 15_000;
    mock.timers.tick(15_000);
  }
  assert.match(note.textContent ?? '', /≈\u00a05\u00a0мин/u);
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  mock.timers.tick(15_000);
  assert.match(note.textContent ?? '', /≈\u00a05\u00a0мин/u);
  assert.equal(notice.hidden, false);
  mock.timers.reset();
});

await test('a storage event refreshes the reading note for its own key only and never writes', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  const stage = STEPS[0]!.id;
  const store = memory();
  const view = new EventTarget();
  const state: { visibilityState: DocumentVisibilityState; defaultView: EventTarget } = {
    visibilityState: 'hidden',
    defaultView: view,
  };
  const page = Object.assign(new EventTarget(), state);
  const note: { textContent: string | null } = { textContent: '' };
  countReading(page, stage, note, () => 1_000_000, store);
  assert.match(note.textContent ?? '', /меньше минуты/u);
  const external = JSON.stringify({ version: 1, seconds: { [stage]: 180 } });
  store.setItem(READING_KEY, external);
  view.dispatchEvent(storageEvent('foreign-key'));
  view.dispatchEvent(storageEvent(READING_KEY));
  assert.match(note.textContent ?? '', /≈\u00a03\u00a0мин/u);
  assert.equal(store.getItem(READING_KEY), external, 'a storage event only redraws');
  const later = JSON.stringify({ version: 1, seconds: { [stage]: 240 } });
  store.setItem(READING_KEY, later);
  view.dispatchEvent(storageEvent('foreign-key'));
  assert.match(note.textContent ?? '', /≈\u00a03\u00a0мин/u);
  view.dispatchEvent(storageEvent(READING_KEY));
  assert.match(note.textContent ?? '', /≈\u00a04\u00a0мин/u);
  const closedState: { visibilityState: DocumentVisibilityState; defaultView: EventTarget } = {
    visibilityState: 'hidden',
    defaultView: new EventTarget(),
  };
  const hiddenNote: { textContent: string | null } = { textContent: '' };
  countReading(
    Object.assign(new EventTarget(), closedState),
    stage,
    hiddenNote,
    () => 1_000_000,
    null,
  );
  assert.match(hiddenNote.textContent ?? '', /меньше минуты/u);
  mock.timers.reset();
});
