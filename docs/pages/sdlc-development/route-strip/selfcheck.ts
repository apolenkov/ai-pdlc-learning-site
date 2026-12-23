// Final self-check becomes checkable: marks stay in this browser, a full set gives a short success click
// and fills the step's dot on the route strip; the last lesson mounts the final card and its path on.
import { mountFinale } from './finale.ts';
import { routeLabel, type RouteStep } from './model.ts';
import {
  blockedResult,
  hasMarks,
  type Progress,
  setMark,
  type StoreFailure,
  type StoreResult,
} from './progress.ts';
import {
  loadProgress,
  PROGRESS_EVENT,
  resetProgress,
  safeStorage,
  setProgressMark,
  subscribeProgress,
} from './progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';
import { showStorageNotice, storageNoticeElement } from './storage-notice.ts';

const FINAL_STAGES = new Set(['observation', 'i4']);

const syncToggles = (
  toggles: readonly HTMLButtonElement[],
  names: readonly string[],
  marked: ReadonlySet<string>,
): void => {
  toggles.forEach((toggle, index) => {
    toggle.setAttribute('aria-checked', String(marked.has(names[index] ?? '')));
  });
};

/** Lessons of the course the page belongs to: preparation is shared, intent steps keep their own course. */
const stepsOf = (doc: Document): RouteStep[] =>
  doc.body.dataset.course === 'intent' ? STEPS_INTENT : STEPS;

const markedView = (stageId: string, progress: Progress): Set<string> =>
  new Set(progress.marks[stageId] ?? []);

/** The name of the check without a nested answer: a closed worked-answer block stays out of the label. */
const checkLabel = (item: Element, index: number): string => {
  const copy = item.cloneNode(true);
  if (typeof Element !== 'undefined' && copy instanceof Element)
    copy.querySelectorAll('details').forEach((node) => {
      node.remove();
    });
  return copy.textContent?.trim() || `Item ${index + 1}`;
};

const hasSelectedText = (doc: Document): boolean => {
  const selection = typeof doc.getSelection === 'function' ? doc.getSelection() : null;
  return !!selection && !selection.isCollapsed && selection.toString().trim() !== '';
};

const BLOCKED_CLICK = ['a', 'button', 'summary', 'details', 'input', 'label', 'select'].join(', ');

/** Clicks inside controls and on selected text never change a mark; only the toggle and the free item do. */
const togglesMark = (doc: Document, target: EventTarget | null): boolean =>
  !(typeof Element !== 'undefined' && target instanceof Element && target.closest(BLOCKED_CLICK)) &&
  !hasSelectedText(doc);

export const enhanceSelfCheck = (doc: Document, stageId: string): void => {
  const section = doc.getElementById('lesson-check')?.closest('section');
  const items = [...(section?.querySelectorAll<HTMLLIElement>('ul.check > li') ?? [])];
  const steps = stepsOf(doc);
  const step = steps.find((entry) => entry.id === stageId);
  if (!section || !items.length || !step) return;
  const names = items.map((item) => item.dataset.check ?? '');
  if (names.some((name) => !name)) return;
  const label = routeLabel(step);
  const store = safeStorage();
  let memory: Progress | null = null;
  const read = (): StoreResult<Progress> => {
    if (memory) return blockedResult(memory);
    const loaded = loadProgress(store);
    if (!loaded.ok && loaded.reason === 'blocked') memory = loaded.value;
    return loaded;
  };
  const write = (name: string, on: boolean): StoreResult<Progress> => {
    if (memory) {
      const value = setMark(memory, stageId, name, on);
      memory = value;
      return blockedResult(value);
    }
    const result = setProgressMark(store, stageId, name, on);
    if (!result.ok && result.reason === 'blocked') memory = result.value;
    return result;
  };
  const initial = read();
  let marked = markedView(stageId, initial.value);
  const toast = doc.createElement('p');
  toast.className = 'check__toast';
  toast.setAttribute('role', 'status');
  section.querySelector('ul.check')!.after(toast);
  const notice = storageNoticeElement(doc, section, toast);
  const showNotice = (reason: StoreFailure | null): void => {
    showStorageNotice(notice, 'marks', reason);
  };
  showNotice(initial.ok ? null : initial.reason);
  const sync = (celebrate: boolean): void => {
    const complete = names.length > 0 && names.every((name) => marked.has(name));
    toast.textContent = complete ? `${label}: passed — the dot on the route is marked` : '';
    if (complete && celebrate) {
      section.classList.remove('is-celebrating');
      section.offsetWidth; // restart the one-shot animation
      section.classList.add('is-celebrating');
    }
  };
  const toggles: HTMLButtonElement[] = [];
  items.forEach((item, index) => {
    const name = names[index] ?? '';
    const toggle = doc.createElement('button');
    toggle.type = 'button';
    toggle.className = 'check__toggle';
    toggle.setAttribute('role', 'checkbox');
    toggle.setAttribute('aria-label', checkLabel(item, index));
    toggle.setAttribute('aria-checked', String(marked.has(name)));
    item.classList.add('is-checkable');
    item.prepend(toggle);
    toggles.push(toggle);
    const flip = (): void => {
      // The click sets the state the reader sees; a stale screen never flips a mark saved elsewhere.
      const view = write(name, !marked.has(name));
      marked = markedView(stageId, view.value);
      syncToggles(toggles, names, marked);
      showNotice(view.ok ? null : view.reason);
      sync(true);
      dispatchEvent(new Event(PROGRESS_EVENT));
    };
    toggle.addEventListener('click', flip);
    // The item text toggles too, except nested controls and a text selection.
    item.addEventListener('click', (event) => {
      if (togglesMark(doc, event.target)) flip();
    });
  });
  sync(false);
  subscribeProgress(() => {
    const view = read();
    marked = markedView(stageId, view.value);
    syncToggles(toggles, names, marked);
    showNotice(view.ok ? null : view.reason);
    sync(false);
  });
  if (FINAL_STAGES.has(stageId)) mountFinale(doc, section, steps, stageId);
};

/**
 * "Reset progress" on the map: shown only while marks exist, asks once, then clears every mark in
 * this browser.
 */
export const bindReset = (doc: Document): void => {
  const buttons = [...doc.querySelectorAll<HTMLElement>('[data-route-reset]')];
  const show = (): void => {
    const any = hasMarks(loadProgress(safeStorage()).value);
    buttons.forEach((button) => (button.hidden = !any));
  };
  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      // The question stands in the page: the translator of the browser cannot reach a native dialog.
      if (!confirm(button.dataset.label)) return;
      resetProgress(safeStorage());
      dispatchEvent(new Event(PROGRESS_EVENT));
      // The button hides itself; keep keyboard focus on the map instead of losing it.
      const map = doc.getElementById('course-map');
      map?.setAttribute('tabindex', '-1');
      map?.focus({ preventScroll: true });
    });
  });
  subscribeProgress(show);
  show();
};
