// The course map shows reader progress on its own rows: a passed lesson gets the sign and its spoken name.
import { doneStages } from './progress.ts';
import { loadProgress, safeStorage, subscribeProgress } from './progress-store.ts';

const titles = new WeakMap<HTMLAnchorElement, string>();

const applyPassed = (doc: Document): void => {
  const passed = doneStages(loadProgress(safeStorage()).value);
  doc.querySelectorAll<HTMLElement>('#course-map [data-route-id]').forEach((row) => {
    const id = row.dataset.routeId;
    const isPassed = id !== undefined && passed.has(id);
    row.toggleAttribute('data-passed', isPassed);
    const link = row.querySelector<HTMLAnchorElement>('a[href]');
    if (!link) return;
    const title = titles.get(link) ?? link.textContent?.trim() ?? '';
    if (title !== '') titles.set(link, title);
    if (isPassed) link.setAttribute('aria-label', `${title} — passed`);
    else link.removeAttribute('aria-label');
  });
};

/** Mark the passed lesson rows of the map and keep the marks current when progress changes. */
export const mountMapMarks = (doc: Document): void => {
  if (doc.querySelector('#course-map [data-route-id]') === null) return;
  applyPassed(doc);
  subscribeProgress(() => {
    applyPassed(doc);
  });
};
