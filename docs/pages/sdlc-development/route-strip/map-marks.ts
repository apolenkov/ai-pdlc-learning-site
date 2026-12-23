// The course map shows reader progress on its own rows: a passed lesson and the lesson opened last.
import { doneStages } from './progress.ts';
import { loadProgress, safeStorage, subscribeProgress } from './progress-store.ts';

const titles = new WeakMap<HTMLAnchorElement, string>();

/** The link says “passed” aloud; its own title comes back when the mark is taken off. */
const markLink = (link: HTMLAnchorElement, isPassed: boolean): void => {
  const title = titles.get(link) ?? link.textContent?.trim() ?? '';
  if (title !== '') titles.set(link, title);
  if (isPassed) link.setAttribute('aria-label', `${title} — passed`);
  else link.removeAttribute('aria-label');
};

const markRow = (row: HTMLElement, isPassed: boolean, isPlace: boolean): void => {
  row.toggleAttribute('data-passed', isPassed);
  // An additional guide shares the id of its lesson and has no line “You stopped here” of its own.
  row.toggleAttribute('data-here', isPlace && row.querySelector('.course-map__here') !== null);
  const link = row.querySelector<HTMLAnchorElement>('a[href]');
  if (link) markLink(link, isPassed);
};

const applyMarks = (doc: Document): void => {
  const progress = loadProgress(safeStorage()).value;
  const passed = doneStages(progress);
  doc.querySelectorAll<HTMLElement>('#course-map [data-route-id]').forEach((row) => {
    const id = row.dataset.routeId ?? '';
    markRow(row, passed.has(id), id === progress.place?.stage);
  });
};

/** Mark the lesson rows of the map and keep the marks current when progress changes. */
export const mountMapMarks = (doc: Document): void => {
  if (doc.querySelector('#course-map [data-route-id]') === null) return;
  applyMarks(doc);
  subscribeProgress(() => {
    applyMarks(doc);
  });
};
