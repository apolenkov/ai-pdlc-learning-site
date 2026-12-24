// The last open place of a lesson: recorded when a lesson opens and when the section being read changes.
import { ANCHOR, type Place, type Progress, type StoreResult } from './progress/progress.ts';
import {
  loadProgress,
  safeStorage,
  saveProgress,
  type StorageArea,
} from './progress/progress-store.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';

type SectionRef = NonNullable<Place['section']>;

export type PlaceOptions = Readonly<{
  store?: StorageArea | null;
  now?: () => number;
}>;

const SECTION_LINK = 'a[href^="#"]';
const CURRENT_MARK = 'location';
const SECTION_EVENT = 'course-route:section';

/** A lesson of either course: the maps and the landing have no stage or no lesson id. */
const isLessonStage = (stage: string | undefined): stage is string =>
  stage !== undefined &&
  (STEPS.some((step) => step.id === stage) || STEPS_INTENT.some((step) => step.id === stage));

/** The section whose contents link carries the current mark. */
const currentSection = (toc: Element | null): SectionRef | undefined => {
  if (!toc) return undefined;
  const links = [...toc.querySelectorAll<HTMLAnchorElement>(SECTION_LINK)];
  const current = links.find((link) => link.getAttribute('aria-current') === CURRENT_MARK);
  if (!current) return undefined;
  const href = current.getAttribute('href') ?? '';
  const anchor = href.startsWith('#') ? href.slice(1) : '';
  return ANCHOR.test(anchor) ? { anchor, number: links.indexOf(current) + 1 } : undefined;
};

const placeOf = (stage: string, section: SectionRef | undefined, at: number): Place =>
  section ? { stage, at, section } : { stage, at };

/** Write a new place over the stored marks, never over a newer format the page cannot read. */
const writePlace = (store: StorageArea | null, place: Place): StoreResult<Progress> => {
  const loaded = loadProgress(store);
  if (!loaded.ok) return loaded;
  return saveProgress(store, { version: 1, marks: loaded.value.marks, place });
};

const sameSection = (left: SectionRef | undefined, right: SectionRef | undefined): boolean =>
  left?.anchor === right?.anchor && left?.number === right?.number;

/** Remember the lesson on open and its current section while reading; maps never reach here. */
export const mountPlace = (doc: Document, options: PlaceOptions = {}): void => {
  const stage = doc.body.dataset.stage;
  if (!isLessonStage(stage) || doc.getElementById('course-map') !== null) return;
  const store = options.store === undefined ? safeStorage() : options.store;
  const now = options.now ?? Date.now;
  const toc = doc.getElementById('step-toc');
  const save = (section: SectionRef | undefined): void => {
    writePlace(store, placeOf(stage, section, now()));
  };
  let last = currentSection(toc);
  save(last);
  if (!toc) return;
  doc.addEventListener(SECTION_EVENT, () => {
    const next = currentSection(toc);
    if (sameSection(last, next)) return;
    last = next;
    save(next);
  });
};
