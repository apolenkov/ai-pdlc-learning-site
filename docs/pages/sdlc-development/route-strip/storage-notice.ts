// One visible message per page when the browser cannot save progress or a newer course version saved it.
import type { StoreFailure } from './progress.ts';

const BLOCKED_MESSAGE =
  'Saving is unavailable in this browser. Progress and reading time last only on this page until you close it';
const NEWER_MESSAGE = 'Your progress was saved by a newer version of the course. Reload the page';

export const storageNotice = (reason: StoreFailure | null): string | null =>
  reason === null ? null : reason === 'newer' ? NEWER_MESSAGE : BLOCKED_MESSAGE;

type Notice = {
  textContent: string | null;
  hidden?: boolean | string;
};

const noticeReasons = new WeakMap<Notice, Map<string, StoreFailure>>();

/** One visible storage message per page: several consumers may report and clear their own reason. */
export const showStorageNotice = (
  notice: Notice,
  owner: string,
  reason: StoreFailure | null,
): void => {
  let reasons = noticeReasons.get(notice);
  if (!reasons) {
    reasons = new Map();
    noticeReasons.set(notice, reasons);
  }
  if (reason === null) reasons.delete(owner);
  else reasons.set(owner, reason);
  const active: StoreFailure | null = [...reasons.values()].includes('newer')
    ? 'newer'
    : reasons.size > 0
      ? 'blocked'
      : null;
  const text = storageNotice(active);
  notice.textContent = text;
  if ('hidden' in notice) notice.hidden = text === null;
};

export const storageNoticeElement = (
  doc: Document,
  section: Element,
  after: Element,
): HTMLElement => {
  const existing = section.querySelector<HTMLElement>('[data-storage-notice]');
  if (existing) return existing;
  const notice = doc.createElement('p');
  notice.className = 'check__notice';
  notice.setAttribute('role', 'status');
  notice.dataset['storageNotice'] = '';
  notice.hidden = true;
  after.after(notice);
  return notice;
};
