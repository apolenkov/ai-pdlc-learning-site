// Reading time per guide: counted only while the tab is visible, kept only in this browser, never sent.
import {
  READING_KEY,
  addReadingSeconds,
  type StoreFailure,
  type StoreResult,
  type Times,
} from './progress.ts';
import {
  loadReading,
  safeStorage,
  saveReading,
  storageNotice,
  type StorageArea,
} from './progress-store.ts';
import { STEPS } from './steps.ts';

export { READING_KEY };
export type { Times };

/** Read the current time from this browser, including any value just moved from the old key. */
export const readTimes = (store: StorageArea | null): Times => {
  const result = loadReading(store);
  return result.value.seconds;
};

/** Add visible time to one lesson; a failed write still returns the value the page keeps in memory. */
export const addSeconds = (
  store: StorageArea | null,
  stageId: string,
  seconds: number,
): StoreResult<Times> => {
  const loaded = loadReading(store);
  if (!loaded.ok && loaded.reason === 'newer')
    return { ok: false, reason: 'newer', value: loaded.value.seconds };
  if (seconds <= 0) {
    return loaded.ok
      ? { ok: true, value: loaded.value.seconds }
      : { ok: false, reason: 'blocked', value: loaded.value.seconds };
  }
  const next = addReadingSeconds(loaded.value.seconds, stageId, seconds);
  if (!loaded.ok) return { ok: false, reason: 'blocked', value: next };
  const saved = saveReading(store, { version: 1, seconds: next });
  return saved.ok ? { ok: true, value: next } : { ok: false, reason: 'blocked', value: next };
};

/**
 * Rounded, not ceiled like film minutes: a quarter-minute visit reads as "less than a minute", not
 * "≈ 1 min".
 */
const spent = (seconds: number): string =>
  seconds < 60 ? 'under a minute' : `about ${Math.round(seconds / 60)} min`;

/** Only stages of the route count towards the total, so a renamed or removed step leaves no stale minutes. */
export const renderReading = (times: Times, stageId: string): string => {
  const here = times[stageId] ?? 0;
  const route = STEPS.reduce((sum, step) => sum + (times[step.id] ?? 0), 0);
  return `On this step, you spent ${spent(here)}; on the full route, ${spent(route)}. Time stays in this browser and is not sent anywhere; it counts while the tab is visible.`;
};

// shortcut: a visible tab counts even if the reader stepped away; a gap between ticks (sleep, frozen tab) counts at most two ticks.
const TICK_MS = 15_000;

export const trackReading = (doc: Document, stageId: string): void => {
  const section = doc.getElementById('lesson-check')?.closest('section');
  if (!section || !STEPS.some((step) => step.id === stageId)) return;
  const note = doc.createElement('p');
  note.className = 'reading-time';
  const notice = doc.createElement('p');
  notice.className = 'reading-time__notice';
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  // Under the self-check list, above the collapsed handoff, so opening it does not push the note away.
  section.insertBefore(note, section.querySelector(':scope > #implementation'));
  note.after(notice);
  countReading(doc, stageId, note, Date.now, safeStorage(), notice);
};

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
  const setNotice = (reason: StoreFailure | null): void => {
    if (!notice) return;
    const text = storageNotice(reason);
    notice.textContent = text;
    if ('hidden' in notice) notice.hidden = text === null;
  };
  const show = (result: StoreResult<Times>): void => {
    note.textContent = renderReading(result.value, stageId);
    setNotice(result.ok ? null : result.reason);
  };
  const add = (seconds: number): StoreResult<Times> => {
    if (memory !== null) {
      const next = addReadingSeconds(memory, stageId, seconds);
      memory = next;
      return { ok: false, reason: 'blocked', value: next };
    }
    const result = addSeconds(store, stageId, seconds);
    if (!result.ok && result.reason === 'blocked') memory = result.value;
    return result;
  };
  const flush = (): void => {
    if (since) {
      const at = now();
      const seconds = Math.min(at - since, TICK_MS * 2) / 1000;
      since = at;
      show(add(seconds));
    } else {
      const result = loadReading(store);
      if (!result.ok && result.reason === 'blocked') memory = result.value.seconds;
      show(
        result.ok
          ? { ok: true, value: result.value.seconds }
          : { ok: false, reason: result.reason, value: result.value.seconds },
      );
    }
  };
  page.addEventListener('visibilitychange', () => {
    flush();
    since = page.visibilityState === 'visible' ? now() : 0;
  });
  page.defaultView?.addEventListener('pagehide', flush);
  page.defaultView?.addEventListener('storage', () => {
    if (memory !== null) return;
    const result = loadReading(store);
    note.textContent = renderReading(result.value.seconds, stageId);
    setNotice(result.ok ? null : result.reason);
  });
  setInterval(flush, TICK_MS);
  flush();
};
