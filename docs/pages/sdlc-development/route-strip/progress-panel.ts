// Progress on both course maps: passed steps and film minutes, a progress file and a reset.
import { countOf } from '../guides/renderer/common.ts';
import { minuteCount, routeState, type RouteStep } from './model.ts';
import { doneStages, type Marks, type Progress, type StoreFailure } from './progress.ts';
import { importProgressFile, progressFileName, serializeProgressFile } from './progress-file.ts';
import {
  failureReason,
  loadProgress,
  loadReading,
  PROGRESS_EVENT,
  resetProgress,
  safeStorage,
  type StorageArea,
  subscribeProgress,
  writeProgressState,
} from './progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';
import { storageNotice } from './storage-notice.ts';

export type PanelSummary = Readonly<{ steps: string; video: string | undefined }>;

type FileFailure =
  'too-large' | 'not-json' | 'wrong-format' | 'wrong-version' | 'wrong-shape' | 'bad-name';

const ADDED_FORMS = 'Added # progress item|Added # progress items';
const SKIPPED_FORMS = '# unknown item skipped|# unknown items skipped';
const CLEAR_QUESTION = 'Clear progress?';
const CLEAR_DONE = 'Progress cleared';

const FILE_FAILURES: Readonly<Record<FileFailure, string>> = {
  'too-large':
    'This progress file is larger than 64 KB, so it cannot be loaded. Choose a smaller file saved with “Save to a file”.',
  'not-json':
    'This is not a course progress file: the text is not valid JSON. Choose a file saved with “Save to a file”.',
  'wrong-format':
    'This is not a course progress file: the course format name is missing or wrong. Choose a file saved with “Save to a file”.',
  'wrong-version':
    'This progress file was saved by another version of the course. Update this page and save the progress again with “Save to a file”.',
  'wrong-shape':
    'This progress file is damaged or incomplete: some fields have the wrong shape. Save the progress again with “Save to a file”.',
  'bad-name':
    'This progress file has invalid lesson or check names. Save the progress again from this course with “Save to a file”.',
};

export const progressSummary = (steps: readonly RouteStep[], progress: Progress): PanelSummary => {
  const done = doneStages(progress);
  const required = steps.filter((step) => step.required);
  const passed = required.filter((step) => done.has(step.id)).length;
  const state = routeState([...steps], null, done);
  const total = state.passedSeconds + state.leftSeconds;
  return {
    steps: `${passed} of ${required.length} required steps passed.`,
    video:
      total <= 0
        ? undefined
        : `Video: ${minuteCount(state.passedSeconds)} min in passed lessons, ${minuteCount(state.leftSeconds)} min left.`,
  };
};

const countMarks = (marks: Marks): number =>
  Object.values(marks).reduce((total, names) => total + names.length, 0);

export const importMessage = (added: number, skipped: number): string => {
  const parts = [countOf(added, ADDED_FORMS)];
  if (skipped > 0) parts.push(countOf(skipped, SKIPPED_FORMS));
  return parts.join('; ');
};

export const fileFailure = (reason: FileFailure): string => FILE_FAILURES[reason];

type PanelView = Readonly<{
  stepsText: HTMLElement | null;
  videoText: HTMLElement | null;
  actions: HTMLElement | null;
  saveButton: HTMLButtonElement | null;
  loadButton: HTMLButtonElement | null;
  fileInput: HTMLInputElement | null;
  clearButton: HTMLButtonElement | null;
  confirmButton: HTMLButtonElement | null;
  cancelButton: HTMLButtonElement | null;
  message: HTMLElement | null;
}>;

const panelView = (doc: Document): PanelView => ({
  stepsText: doc.querySelector<HTMLElement>('#pp-steps'),
  videoText: doc.querySelector<HTMLElement>('#pp-video'),
  actions: doc.querySelector<HTMLElement>('#pp-actions'),
  saveButton: doc.querySelector<HTMLButtonElement>('#pp-save'),
  loadButton: doc.querySelector<HTMLButtonElement>('#pp-load'),
  fileInput: doc.querySelector<HTMLInputElement>('#pp-file'),
  clearButton: doc.querySelector<HTMLButtonElement>('#pp-clear'),
  confirmButton: doc.querySelector<HTMLButtonElement>('#pp-confirm'),
  cancelButton: doc.querySelector<HTMLButtonElement>('#pp-cancel'),
  message: doc.querySelector<HTMLElement>('#pp-message'),
});

type PanelContext = Readonly<{
  document: Document;
  view: PanelView;
  steps: readonly RouteStep[];
  storage: StorageArea | null;
}>;

const noticeText = (reason: StoreFailure | null): string => storageNotice(reason) ?? '';

const say = (context: PanelContext, text: string): void => {
  const message = context.view.message;
  if (message) message.textContent = text;
};

const refresh = (context: PanelContext): void => {
  const progress = loadProgress(context.storage);
  const reading = loadReading(context.storage);
  const summary = progressSummary(context.steps, progress.value);
  const view = context.view;
  if (view.stepsText) view.stepsText.textContent = summary.steps;
  if (view.videoText) view.videoText.textContent = summary.video ?? '';
  if (view.message) view.message.textContent = noticeText(failureReason(progress, reading));
};

const hideConfirm = (context: PanelContext): void => {
  const { confirmButton, cancelButton, clearButton } = context.view;
  const active = context.document.activeElement;
  const lostFocus = active === confirmButton || active === cancelButton;
  if (confirmButton) confirmButton.hidden = true;
  if (cancelButton) cancelButton.hidden = true;
  if (lostFocus) clearButton?.focus();
};

const downloadProgress = (context: PanelContext): void => {
  hideConfirm(context);
  const progress = loadProgress(context.storage);
  const reading = loadReading(context.storage);
  if (!progress.ok || !reading.ok) {
    say(context, noticeText(failureReason(progress, reading)));
    return;
  }
  const text = serializeProgressFile(progress.value, reading.value);
  const url = URL.createObjectURL(new Blob([text]));
  const link = context.document.createElement('a');
  link.href = url;
  link.download = progressFileName();
  context.document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const askClear = (context: PanelContext): void => {
  const confirmButton = context.view.confirmButton;
  const cancelButton = context.view.cancelButton;
  if (!confirmButton) return;
  confirmButton.hidden = false;
  if (cancelButton) cancelButton.hidden = false;
  say(context, CLEAR_QUESTION);
  confirmButton.focus();
};

const cancelClear = (context: PanelContext): void => {
  hideConfirm(context);
  say(context, '');
  const clearButton = context.view.clearButton;
  if (clearButton) clearButton.focus();
};

const confirmClear = (context: PanelContext): void => {
  hideConfirm(context);
  const cleared = resetProgress(context.storage);
  dispatchEvent(new Event(PROGRESS_EVENT));
  refresh(context);
  say(context, cleared.ok ? CLEAR_DONE : noticeText(cleared.reason));
  const clearButton = context.view.clearButton;
  if (clearButton) clearButton.focus();
};

const openPicker = (context: PanelContext): void => {
  hideConfirm(context);
  const input = context.view.fileInput;
  if (!input) return;
  input.value = '';
  input.click();
};

const importRaw = (context: PanelContext, raw: string): void => {
  const current = loadProgress(context.storage);
  const reading = loadReading(context.storage);
  if (failureReason(current, reading) === 'newer') {
    refresh(context);
    return;
  }
  const merged = importProgressFile(raw, current.value, reading.value);
  if (!merged.ok) {
    say(context, fileFailure(merged.reason));
    return;
  }
  const written = writeProgressState(context.storage, merged.value.progress, merged.value.reading);
  dispatchEvent(new Event(PROGRESS_EVENT));
  refresh(context);
  if (!written.ok) {
    say(context, noticeText(written.reason));
    return;
  }
  const added = countMarks(merged.value.progress.marks) - countMarks(current.value.marks);
  say(context, importMessage(added, merged.value.skippedNames));
};

const readFile = (context: PanelContext): void => {
  const input = context.view.fileInput;
  const file = input?.files?.[0];
  if (!input || !file) return;
  void file
    .text()
    .then((raw) => {
      input.value = '';
      importRaw(context, raw);
    })
    .catch(() => undefined);
};

const handleKeydown = (context: PanelContext, event: KeyboardEvent): void => {
  const confirmButton = context.view.confirmButton;
  if (event.key === 'Escape' && confirmButton && !confirmButton.hidden) cancelClear(context);
};

const bind = (context: PanelContext): void => {
  const view = context.view;
  view.saveButton?.addEventListener('click', () => {
    downloadProgress(context);
  });
  view.loadButton?.addEventListener('click', () => {
    openPicker(context);
  });
  view.fileInput?.addEventListener('change', () => {
    readFile(context);
  });
  view.clearButton?.addEventListener('click', () => {
    askClear(context);
  });
  view.confirmButton?.addEventListener('click', () => {
    confirmClear(context);
  });
  view.cancelButton?.addEventListener('click', () => {
    cancelClear(context);
  });
  context.document.addEventListener('keydown', (event) => {
    handleKeydown(context, event);
  });
};

/** Both maps only: a fresh summary follows marks, files, reset and another tab. */
export const mountProgressPanel = (
  doc: Document,
  options: Readonly<{ store?: StorageArea | null }> = {},
): void => {
  if (!doc.querySelector('#progress-panel')) return;
  const view = panelView(doc);
  const steps = doc.body.dataset.course === 'intent' ? STEPS_INTENT : STEPS;
  const storage = options.store === undefined ? safeStorage() : options.store;
  const context: PanelContext = { document: doc, view, steps, storage };
  if (view.actions) view.actions.hidden = false;
  bind(context);
  subscribeProgress((source) => {
    if (source === 'elsewhere') hideConfirm(context);
    refresh(context);
  });
  refresh(context);
};
