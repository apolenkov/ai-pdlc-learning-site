// Progress on both course maps: passed steps and film minutes, a progress file and a reset.
import { countOf } from '../guides/renderer/common.ts';
import { routeState, type RouteStep } from './model.ts';
import { doneStages, type Marks, type Progress } from './progress.ts';
import { importProgressFile, progressFileName, serializeProgressFile } from './progress-file.ts';
import {
  loadProgress,
  loadReading,
  PROGRESS_EVENT,
  resetProgress,
  safeStorage,
  saveProgress,
  saveReading,
  type StorageArea,
  subscribeProgress,
} from './progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';
import { storageNotice } from './storage-notice.ts';

export type PanelSummary = Readonly<{ steps: string; video: string | undefined }>;

type FileFailure =
  'too-large' | 'not-json' | 'wrong-format' | 'wrong-version' | 'wrong-shape' | 'bad-name';

const SECONDS_PER_MINUTE = 60;
const ADDED_FORMS = 'Added # mark|Added # marks';
const SKIPPED_FORMS = '# unknown item skipped|# unknown items skipped';
const CLEAR_QUESTION = 'Clear marks?';
const CLEAR_DONE = 'Cleared';

const FILE_FAILURES: Readonly<Record<FileFailure, string>> = {
  'too-large': 'File too large',
  'not-json': 'Not JSON',
  'wrong-format': 'Wrong format',
  'wrong-version': 'Wrong version',
  'wrong-shape': 'File damaged',
  'bad-name': 'Invalid names',
};

const roundMinutes = (seconds: number): number => Math.round(seconds / SECONDS_PER_MINUTE);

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
        : `Video: ${roundMinutes(state.passedSeconds)} min watched, ${roundMinutes(state.leftSeconds)} min left.`,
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

type View = Readonly<{
  s: HTMLElement | null;
  v: HTMLElement | null;
  ac: HTMLElement | null;
  sa: HTMLButtonElement | null;
  lo: HTMLButtonElement | null;
  fi: HTMLInputElement | null;
  cl: HTMLButtonElement | null;
  co: HTMLButtonElement | null;
  ms: HTMLElement | null;
}>;

const panelView = (doc: Document): View => ({
  s: doc.querySelector<HTMLElement>('#pp-steps'),
  v: doc.querySelector<HTMLElement>('#pp-video'),
  ac: doc.querySelector<HTMLElement>('#pp-actions'),
  sa: doc.querySelector<HTMLButtonElement>('#pp-save'),
  lo: doc.querySelector<HTMLButtonElement>('#pp-load'),
  fi: doc.querySelector<HTMLInputElement>('#pp-file'),
  cl: doc.querySelector<HTMLButtonElement>('#pp-clear'),
  co: doc.querySelector<HTMLButtonElement>('#pp-confirm'),
  ms: doc.querySelector<HTMLElement>('#pp-message'),
});

type Ctx = Readonly<{
  v: View;
  st: readonly RouteStep[];
  so: StorageArea | null;
}>;

const say = (ctx: Ctx, text: string): void => {
  const message = ctx.v.ms;
  if (message) message.textContent = text;
};

const refresh = (ctx: Ctx): void => {
  const loaded = loadProgress(ctx.so);
  const summary = progressSummary(ctx.st, loaded.value);
  const steps = ctx.v.s;
  if (steps) steps.textContent = summary.steps;
  const video = ctx.v.v;
  if (video) video.textContent = summary.video ?? '';
  const message = ctx.v.ms;
  if (message) message.textContent = loaded.ok ? '' : (storageNotice(loaded.reason) ?? '');
};

const hideConfirm = (view: View): void => {
  const confirm = view.co;
  if (confirm) confirm.hidden = true;
};

const save = (ctx: Ctx): void => {
  hideConfirm(ctx.v);
  const progress = loadProgress(ctx.so).value;
  const reading = loadReading(ctx.so).value;
  const text = serializeProgressFile(progress, reading);
  const url = URL.createObjectURL(new Blob([text]));
  const link = document.createElement('a');
  link.href = url;
  link.download = progressFileName();
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const askClear = (ctx: Ctx): void => {
  const confirm = ctx.v.co;
  if (!confirm) return;
  confirm.hidden = false;
  say(ctx, CLEAR_QUESTION);
};

const confirmClear = (ctx: Ctx): void => {
  hideConfirm(ctx.v);
  const cleared = resetProgress(ctx.so);
  dispatchEvent(new Event(PROGRESS_EVENT));
  refresh(ctx);
  if (cleared.ok) say(ctx, CLEAR_DONE);
};

const openPicker = (ctx: Ctx): void => {
  hideConfirm(ctx.v);
  const input = ctx.v.fi;
  if (!input) return;
  const field = input;
  field.value = '';
  input.click();
};

const importRaw = (ctx: Ctx, raw: string): void => {
  const current = loadProgress(ctx.so);
  if (!current.ok && current.reason === 'newer') {
    refresh(ctx);
    return;
  }
  const reading = loadReading(ctx.so).value;
  const merged = importProgressFile(raw, current.value, reading);
  if (!merged.ok) {
    say(ctx, fileFailure(merged.reason));
    return;
  }
  const written = saveProgress(ctx.so, merged.value.progress);
  saveReading(ctx.so, merged.value.reading);
  const added = countMarks(written.value.marks) - countMarks(current.value.marks);
  dispatchEvent(new Event(PROGRESS_EVENT));
  refresh(ctx);
  say(ctx, importMessage(added, merged.value.skippedNames));
};

const readFile = (ctx: Ctx, input: HTMLInputElement): void => {
  const file = input.files?.[0];
  if (!file) return;
  void file
    .text()
    .then((raw) => {
      const field = input;
      field.value = '';
      importRaw(ctx, raw);
    })
    .catch(() => undefined);
};

const bind = (ctx: Ctx): void => {
  const view = ctx.v;
  view.sa?.addEventListener('click', () => {
    save(ctx);
  });
  view.lo?.addEventListener('click', () => {
    openPicker(ctx);
  });
  view.fi?.addEventListener('change', () => {
    if (view.fi) readFile(ctx, view.fi);
  });
  view.cl?.addEventListener('click', () => {
    askClear(ctx);
  });
  view.co?.addEventListener('click', () => {
    confirmClear(ctx);
  });
};

/** Both maps only: a fresh summary follows marks, files, reset and another tab. */
export const mountProgressPanel = (doc: Document): void => {
  if (!doc.querySelector('#progress-panel')) return;
  const view = panelView(doc);
  const steps = doc.body.dataset.course === 'intent' ? STEPS_INTENT : STEPS;
  const ctx: Ctx = { v: view, st: steps, so: safeStorage() };
  if (view.ac) view.ac.hidden = false;
  bind(ctx);
  subscribeProgress((source) => {
    if (source === 'elsewhere') hideConfirm(view);
    refresh(ctx);
  });
  refresh(ctx);
};
