// Reading time per guide: counted only while the tab is visible, kept only in this browser, never sent.
import { STEPS, STEPS_INTENT } from '../steps.ts';
import {
  addReadingSeconds,
  failedResult,
  okResult,
  type Reading,
  READING_KEY,
  type StoreFailure,
  type StoreResult,
  type Times,
} from './progress.ts';
import { loadReading, safeStorage, saveReading, type StorageArea } from './progress-store.ts';
import { showStorageNotice, storageNoticeElement } from './storage-notice.ts';

export { READING_KEY };
export type { Times };

/** Add visible time to one lesson; a failed write still returns the value the page keeps in memory. */
export const addSeconds = (
  store: StorageArea | null,
  stageId: string,
  seconds: number,
): StoreResult<Times> => {
  const loaded = loadReading(store);
  if (!loaded.ok && loaded.reason === 'newer') return failedResult('newer', loaded.value.seconds);
  if (seconds <= 0) return asTimes(loaded);
  const next = addReadingSeconds(loaded.value.seconds, stageId, seconds);
  if (!loaded.ok) return failedResult(loaded.reason, next);
  const saved = saveReading(store, { version: 1, seconds: next });
  return saved.ok ? okResult(next) : failedResult(saved.reason, next);
};

/**
 * Rounded, not ceiled like film minutes: a quarter-minute visit reads as "less than a minute", not
 * "≈ 1 min".
 */
const SECONDS_IN_MINUTE = 60;
const MILLISECONDS_IN_SECOND = 1000;

const spent = (seconds: number): string =>
  seconds < SECONDS_IN_MINUTE
    ? 'under a minute'
    : `about ${Math.round(seconds / SECONDS_IN_MINUTE)} min`;

/** Only stages of the course the page belongs to count towards its total. */
export const renderReading = (times: Times, stageId: string): string => {
  const here = times[stageId] ?? 0;
  const steps = STEPS.some((step) => step.id === stageId) ? STEPS : STEPS_INTENT;
  const route = steps.reduce((sum, step) => sum + (times[step.id] ?? 0), 0);
  return `On this step, you spent ${spent(here)}; on the full route, ${spent(route)}. Time stays in this browser and is not sent anywhere; it counts while the tab is visible.`;
};

// shortcut: a visible tab counts even if the reader stepped away; a gap between ticks (sleep, frozen tab) counts at most two ticks.
const TICK_MS = 15_000;
const MAX_GAP_MS = TICK_MS * 2;

export const trackReading = (doc: Document, stageId: string): void => {
  const section = doc.getElementById('lesson-check')?.closest('section');
  const known =
    STEPS.some((step) => step.id === stageId) || STEPS_INTENT.some((step) => step.id === stageId);
  if (!section || !known) return;
  const note = doc.createElement('p');
  note.className = 'reading-time';
  // Under the self-check list, above the collapsed handoff, so opening it does not push the note away.
  section.insertBefore(note, section.querySelector(':scope > #implementation'));
  const notice = storageNoticeElement(doc, section, note);
  countReading(doc, stageId, note, Date.now, safeStorage(), notice);
};

const asTimes = (result: StoreResult<Reading>): StoreResult<Times> => ({
  ...result,
  value: result.value.seconds,
});

/** The counting half of trackReading, kept apart from the DOM so a test can drive it with a fake page and clock. */
export const countReading = (
  page: Pick<Document, 'visibilityState' | 'addEventListener'> & {
    defaultView: Pick<Window, 'addEventListener'> | null;
  },
  stageId: string,
  note: { textContent: string | null },
  now: () => number = Date.now,
  store: StorageArea | null = safeStorage(),
  notice?: { textContent: string | null; hidden?: boolean | string },
): void => {
  let since = page.visibilityState === 'visible' ? now() : 0;
  let memory: Times | null = null;
  let memoryReason: StoreFailure = 'blocked';
  const show = (result: StoreResult<Times>): void => {
    Object.assign(note, { textContent: renderReading(result.value, stageId) });
    if (notice) showStorageNotice(notice, 'reading', result.ok ? null : result.reason);
  };
  const add = (seconds: number): StoreResult<Times> => {
    if (memory !== null) {
      const next = addReadingSeconds(memory, stageId, seconds);
      memory = next;
      return failedResult(memoryReason, next);
    }
    const result = addSeconds(store, stageId, seconds);
    if (!result.ok && result.reason !== 'newer') {
      memory = result.value;
      memoryReason = result.reason;
    }
    return result;
  };
  /** With no counting running: show the memory of a failed write, or read the stored value again. */
  const showSaved = (): void => {
    if (memory !== null) {
      show(failedResult(memoryReason, memory));
      return;
    }
    const result = loadReading(store);
    if (!result.ok && result.reason !== 'newer') {
      memory = result.value.seconds;
      memoryReason = result.reason;
    }
    show(asTimes(result));
  };
  const flush = (): void => {
    if (!since) {
      showSaved();
      return;
    }
    const at = now();
    const seconds = Math.min(at - since, MAX_GAP_MS) / MILLISECONDS_IN_SECOND;
    since = at;
    show(add(seconds));
  };
  page.addEventListener('visibilitychange', () => {
    flush();
    since = page.visibilityState === 'visible' ? now() : 0;
  });
  page.defaultView?.addEventListener('pagehide', flush);
  page.defaultView?.addEventListener('storage', (event) => {
    if (memory !== null || (event.key !== READING_KEY && event.key !== null)) return;
    show(asTimes(loadReading(store)));
  });
  setInterval(flush, TICK_MS);
  flush();
};
