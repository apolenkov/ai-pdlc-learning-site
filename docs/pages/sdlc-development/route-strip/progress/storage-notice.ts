// One visible message per page when the browser cannot save progress or a newer course version saved it.
import type { StoreFailure } from './progress.ts';

const MESSAGES: Readonly<Record<StoreFailure, string>> = {
  blocked:
    'This browser does not allow the course to save anything, so progress and reading time are lost when you leave this page. Allow site data in the browser settings, reload the page and mark the checks again.',
  full: 'Browser storage has no free space for this site, so the last changes were not saved and are lost when you leave this page. Free some space in the browser, reload the page and mark the checks again.',
  newer:
    'Your progress was saved by a newer version of the course, and this page cannot change it. Reload the page to continue with that version.',
};

export const storageNotice = (reason: StoreFailure | null): string | null =>
  reason === null ? null : MESSAGES[reason];

interface Notice {
  textContent: string | null;
  hidden?: boolean | string;
}

const noticeReasons = new WeakMap<Notice, Map<string, StoreFailure>>();

const activeReason = (reasons: ReadonlyMap<string, StoreFailure>): StoreFailure | null => {
  const values = [...reasons.values()];
  if (values.includes('newer')) return 'newer';
  if (values.includes('full')) return 'full';
  return values.length > 0 ? 'blocked' : null;
};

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
  const text = storageNotice(activeReason(reasons));
  Object.assign(
    notice,
    'hidden' in notice ? { textContent: text, hidden: text === null } : { textContent: text },
  );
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
  notice.dataset.storageNotice = '';
  notice.hidden = true;
  after.after(notice);
  return notice;
};
