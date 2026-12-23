// Final self-check becomes checkable: marks stay in this browser, a full set gives a short success click
// and fills the step's dot on the route strip; the last lesson mounts the final card and its path on.
import { mountFinale } from './finale.ts';
import { routeLabel, type RouteStep } from './model.ts';
import { blockedResult, hasMarks, type Progress, setMark, type StoreResult } from './progress.ts';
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
const BLOCKED_CLICK = ['a', 'button', 'summary', 'details', 'input', 'label', 'select'].join(', ');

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
  if (copy instanceof Element)
    copy.querySelectorAll('details').forEach((node) => {
      node.remove();
    });
  const text = copy.textContent?.trim() ?? '';
  return text === '' ? `Item ${index + 1}` : text;
};

const hasSelectedText = (doc: Document): boolean => {
  const selection = doc.getSelection();
  return selection !== null && !selection.isCollapsed && selection.toString().trim() !== '';
};

const isBlockedTarget = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(BLOCKED_CLICK) !== null;

/** Clicks inside controls and on selected text never change a mark; only the toggle and the free item do. */
const togglesMark = (doc: Document, target: EventTarget | null): boolean =>
  !isBlockedTarget(target) && !hasSelectedText(doc);

type FoundCheck = Readonly<{
  section: Element;
  ul: Element;
  items: readonly HTMLLIElement[];
  step: RouteStep;
  names: readonly string[];
}>;

const findCheck = (doc: Document, stageId: string): FoundCheck | null => {
  const section = doc.getElementById('lesson-check')?.closest('section');
  const items = [...(section?.querySelectorAll<HTMLLIElement>('ul.check > li') ?? [])];
  const step = stepsOf(doc).find((entry) => entry.id === stageId);
  const ul = section?.querySelector('ul.check');
  if (!section || !ul || !step || items.length === 0) return null;
  const names = items.map((item) => item.dataset.check ?? '');
  if (names.some((name) => name === '')) return null;
  return { section, ul, items, step, names };
};

type ProgressAccess = Readonly<{
  read: () => StoreResult<Progress>;
  write: (name: string, on: boolean) => StoreResult<Progress>;
}>;

const createProgressAccess = (store: Storage | null, stageId: string): ProgressAccess => {
  let memory: Progress | null = null;
  const read = (): StoreResult<Progress> => {
    if (memory) return blockedResult(memory);
    const loaded = loadProgress(store);
    if (!loaded.ok && loaded.reason === 'blocked') memory = loaded.value;
    return loaded;
  };
  const write = (name: string, on: boolean): StoreResult<Progress> => {
    if (memory) {
      memory = setMark(memory, stageId, name, on);
      return blockedResult(memory);
    }
    const result = setProgressMark(store, stageId, name, on);
    if (!result.ok && result.reason === 'blocked') memory = result.value;
    return result;
  };
  return { read, write };
};

type Toast = Readonly<{ node: HTMLParagraphElement; show: (text: string) => void }>;

const createToast = (doc: Document, ul: Element): Toast => {
  const node = doc.createElement('p');
  node.className = 'check__toast';
  node.setAttribute('role', 'status');
  ul.after(node);
  const show = (text: string): void => {
    node.textContent = text;
  };
  return { node, show };
};

type MarkState = Readonly<{
  view: () => ReadonlySet<string>;
  load: (progress: Progress) => void;
}>;

const createMarkState = (stageId: string, initial: Progress): MarkState => {
  let marked = markedView(stageId, initial);
  return {
    view: () => marked,
    load: (progress) => {
      marked = markedView(stageId, progress);
    },
  };
};

const restartCelebration = (section: Element): void => {
  section.classList.remove('is-celebrating');
  section.getBoundingClientRect();
  section.classList.add('is-celebrating');
};

type CheckView = Readonly<{
  section: Element;
  toast: Toast;
  names: readonly string[];
  toggles: HTMLButtonElement[];
  label: string;
  marks: MarkState;
}>;

const toastText = (
  label: string,
  names: readonly string[],
  marked: ReadonlySet<string>,
): string => {
  const complete = names.length > 0 && names.every((name) => marked.has(name));
  return complete ? `${label}: passed — the dot on the route is marked` : '';
};

const showCheck = (view: CheckView, progress: Progress, celebrate: boolean): void => {
  view.marks.load(progress);
  const marked = view.marks.view();
  syncToggles(view.toggles, view.names, marked);
  const text = toastText(view.label, view.names, marked);
  view.toast.show(text);
  if (celebrate && text !== '') restartCelebration(view.section);
};

const showNotice = (notice: HTMLElement, result: StoreResult<Progress>): void => {
  showStorageNotice(notice, 'marks', result.ok ? null : result.reason);
};

const makeToggle = (doc: Document, item: HTMLLIElement, index: number): HTMLButtonElement => {
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'check__toggle';
  toggle.setAttribute('role', 'checkbox');
  toggle.setAttribute('aria-label', checkLabel(item, index));
  item.classList.add('is-checkable');
  item.prepend(toggle);
  return toggle;
};

type CheckInput = Readonly<{
  doc: Document;
  found: FoundCheck;
  access: ProgressAccess;
  view: CheckView;
  onResult: (result: StoreResult<Progress>, celebrate: boolean) => void;
}>;

const bindItem = (input: CheckInput, index: number): void => {
  const item = input.found.items[index];
  const name = input.found.names[index];
  if (!item || name === undefined) return;
  const toggle = makeToggle(input.doc, item, index);
  input.view.toggles.push(toggle);
  let toggled = 0;
  const flip = (): void => {
    const on = !input.view.marks.view().has(name);
    input.onResult(input.access.write(name, on), true);
    dispatchEvent(new Event(PROGRESS_EVENT));
  };
  toggle.addEventListener('click', flip);
  item.addEventListener('click', (event) => {
    if (event.detail === 1) {
      toggled = 0;
      if (!togglesMark(input.doc, event.target)) return;
      toggled += 1;
      flip();
      return;
    }
    if (event.detail === 2 && toggled % 2 === 1) {
      toggled += 1;
      flip();
    }
  });
};

export const enhanceSelfCheck = (doc: Document, stageId: string): void => {
  const found = findCheck(doc, stageId);
  if (!found) return;
  const access = createProgressAccess(safeStorage(), stageId);
  const initial = access.read();
  const toast = createToast(doc, found.ul);
  const notice = storageNoticeElement(doc, found.section, toast.node);
  const marks = createMarkState(stageId, initial.value);
  const view: CheckView = {
    section: found.section,
    toast,
    names: found.names,
    toggles: [],
    label: routeLabel(found.step),
    marks,
  };
  const onResult = (result: StoreResult<Progress>, celebrate: boolean): void => {
    showNotice(notice, result);
    showCheck(view, result.value, celebrate);
  };
  const input: CheckInput = { doc, found, access, view, onResult };
  for (const [index] of found.items.entries()) bindItem(input, index);
  onResult(initial, false);
  subscribeProgress(() => {
    onResult(access.read(), false);
  });
  if (FINAL_STAGES.has(stageId))
    mountFinale(doc, { after: found.section, steps: stepsOf(doc), stageId });
};

/**
 * "Reset progress" on the map: shown only while marks exist, asks once, then clears every mark in
 * this browser.
 */
export const bindReset = (doc: Document): void => {
  const buttons = [...doc.querySelectorAll<HTMLElement>('[data-route-reset]')];
  const show = (): void => {
    const any = hasMarks(loadProgress(safeStorage()).value);
    for (const button of buttons) button.hidden = !any;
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
