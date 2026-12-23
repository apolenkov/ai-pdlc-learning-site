// The third navigation level: one line "home → section → page" in the
// document flow under the fixed menu and course strip.
import { GROUP_WORDS, routeLabel, type RouteStep } from './model.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';

const esc = (text: string): string =>
  text
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;');

export type Crumb = { label: string; href?: string };
type CrumbInput = {
  home: Crumb;
  step?: RouteStep | undefined;
  /** The course page of a step outside the analysis course (the intent course): it stands between home and step. */
  stepCourse?: Crumb | undefined;
  onMap?: boolean;
  /** Name of the course whose map the page shows; the analysis course when absent. */
  mapCourse?: string | undefined;
  section?: Crumb | undefined;
  page?: string;
};

export const crumbItems = (input: CrumbInput): Crumb[] => {
  const items: Crumb[] = [input.home];
  if (input.step && input.stepCourse) {
    items.push(input.stepCourse, {
      label: `Step ${input.step.number} · ${input.step.title}`,
    });
  } else if (input.step) {
    items.push({ label: 'Analysis course', href: 'index.html' });
    items.push({
      label: input.step.number
        ? `${GROUP_WORDS[input.step.group]}\u00a0· ${routeLabel(input.step)}`
        : routeLabel(input.step),
    });
  } else if (input.onMap) {
    items.push({ label: input.mapCourse || 'Analysis course' });
  } else {
    if (input.section && input.section.href !== input.home.href) items.push(input.section);
    if (input.page) items.push({ label: input.page });
  }
  return items;
};

export const renderCrumbs = (items: Crumb[]): string => {
  const last = items.length - 1;
  return `<nav class="site-crumbs" aria-label="Breadcrumbs"><ol>${items
    .map((item, index) =>
      index === last
        ? `<li aria-current="page">${esc(item.label)}</li>`
        : index === 0
          ? `<li>${esc(item.label)}</li>`
          : `<li><a href="${esc(item.href ?? '')}">${esc(item.label)}</a></li>`,
    )
    .join('')}</ol></nav>`;
};

const titleHead = (title: string): string => (title.split('·')[0] ?? '').trim();

type LessonPlace = {
  stage: string | undefined;
  /** Set on the pages of another course (intent); the page of that course is <course>.html. */
  course: string | undefined;
  /** Title of the page: a step of another course starts it with the name of that course. */
  title: string;
};

/** The route step of a page and, for a numbered step of another course, the page of that course. */
const placeOfStep = ({
  stage,
  course,
  title,
}: LessonPlace): Pick<CrumbInput, 'step' | 'stepCourse'> => {
  const courseStep = course
    ? STEPS_INTENT.find((item) => item.id === stage && item.course === course && item.number)
    : undefined;
  return {
    step: courseStep ?? STEPS.find((item) => item.id === stage),
    stepCourse: courseStep ? { label: titleHead(title), href: `${course}.html` } : undefined,
  };
};

/** The crumb line of a lesson page; the build puts it into the HTML. */
export const renderLessonCrumbs = (place: LessonPlace, home: Crumb): string =>
  renderCrumbs(crumbItems({ home, ...placeOfStep(place) }));

const currentMenuItem = (nav: HTMLElement): HTMLAnchorElement | null => {
  const item = nav.querySelector<HTMLAnchorElement>('[data-nav-item][aria-current]');
  const mark = item?.getAttribute('aria-current');
  return mark === 'page' || mark === 'location' ? item : null;
};

/** What the page tells the crumb line: its menu home, route step, map and section. */
const pageCrumbInput = (doc: Document, nav: HTMLElement, home: HTMLAnchorElement): CrumbInput => {
  const section = currentMenuItem(nav);
  const course = doc.body.dataset['course'];
  return {
    home: {
      label: home.textContent?.trim() || 'PDLC Map',
      href: home.getAttribute('href') ?? '',
    },
    ...placeOfStep({ stage: doc.body.dataset['stage'], course, title: doc.title }),
    onMap: !!doc.getElementById('course-map'),
    // The intent course page carries the same map: its crumb names that course, not the analysis one.
    mapCourse: (course && titleHead(doc.title)) || undefined,
    section: section
      ? {
          label: section.textContent?.trim() || '',
          href: section.getAttribute('href') ?? '',
        }
      : undefined,
    page: titleHead(doc.title) || doc.querySelector('h1')?.textContent?.trim() || '',
  };
};

export const mountCrumbs = (doc: Document): void => {
  const nav = doc.querySelector<HTMLElement>('[data-global-nav]');
  if (!nav || nav.classList.contains('deck-topbar') || nav.classList.contains('site-topbar--root'))
    return;
  // A lesson already carries its crumb line after the route strip (renderLessonCrumbs).
  const next = nav.nextElementSibling;
  if (
    next?.classList.contains('site-crumbs') ||
    (next?.classList.contains('course-route') &&
      next.nextElementSibling?.classList.contains('site-crumbs'))
  )
    return;
  const home = nav.querySelector<HTMLAnchorElement>('[data-global-home]');
  if (!home) return;
  const items = crumbItems(pageCrumbInput(doc, nav, home));
  const host = doc.querySelector<HTMLElement>(
    '.shell, .page-shell, .reference-shell, .stage-maturity, main',
  );
  if (!host) return;
  const crumbs = renderCrumbs(items);
  if (host.contains(nav)) nav.insertAdjacentHTML('afterend', crumbs);
  else host.insertAdjacentHTML('afterbegin', crumbs);
};
