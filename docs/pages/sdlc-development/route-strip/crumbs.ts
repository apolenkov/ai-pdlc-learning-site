// The third navigation level: one line "home → stage → page" in the
// document flow under the fixed menu and course strip.
import type { RouteStep } from './model.ts';
import { STEPS, STEPS_INTENT } from './steps.ts';

const esc = (text: string): string =>
  text
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;');

const CRUMBS = 'site-crumbs';

export interface Crumb {
  label: string;
  href?: string;
  /** What the link opens, said after the label: a phrase of its own for the translation. */
  note?: string;
}
/** The first link of every path: the strip of the seven stages on the home page. */
const HOME_LABEL = 'All stages';
const STAGE_NOTE = 'all steps';
/** Part of a stage a page belongs to; the maturity page of a stage is one page. */
type StagePart = 'learning' | 'levels';
interface CrumbInput {
  home: Crumb;
  /** The stage of the page with a link to its learning page; pages outside the stages have none. */
  stage?: Crumb | undefined;
  part?: StagePart | undefined;
  /** The lesson inside the course of a stage. */
  step?: Pick<RouteStep, 'number' | 'title'> | undefined;
  section?: Crumb | undefined;
  page?: string;
}

/** Crumbs of a page inside a stage: the stage, its step, and the switch for the maturity part. */
const stageCrumbs = (home: Crumb, stage: Crumb, input: CrumbInput): Crumb[] => {
  // The switch above the heading is the one way between the two parts of a stage.
  if (input.part === 'levels') return [home, { label: `Maturity level: ${stage.label}` }];
  const items: Crumb[] = [home, input.step ? { ...stage, note: STAGE_NOTE } : stage];
  if (input.step?.number) items.push({ label: `Step ${input.step.number} · ${input.step.title}` });
  else if (input.step) items.push({ label: input.step.title });
  return items;
};

export const crumbItems = (input: CrumbInput): Crumb[] => {
  const home = { ...input.home, label: HOME_LABEL };
  if (input.stage) return stageCrumbs(home, input.stage, input);
  const items: Crumb[] = [home];
  if (input.section && input.section.href !== input.home.href) items.push(input.section);
  if (input.page) items.push({ label: input.page });
  return items;
};

const linkText = ({ label, note }: Crumb): string =>
  note === undefined ? esc(label) : `<span>${esc(label)}</span> · <span>${esc(note)}</span>`;

export const renderCrumbs = (items: Crumb[]): string => {
  const last = items.length - 1;
  return `<nav class="${CRUMBS}" aria-label="Breadcrumbs"><ol>${items
    .map((item, index) =>
      index === last
        ? `<li aria-current="page">${esc(item.label)}</li>`
        : `<li><a href="${esc(item.href ?? '')}">${linkText(item)}</a></li>`,
    )
    .join('')}</ol></nav>`;
};

const titleHead = (title: string): string => (title.split('·')[0] ?? '').trim();

interface PlainPage {
  home: Crumb;
  section: Crumb | undefined;
  title: string;
}

/** The crumb line of a page outside the stages; the build puts it into the HTML. */
export const renderPageCrumbs = ({ home, section, title }: PlainPage): string =>
  renderCrumbs(crumbItems({ home, section, page: titleHead(title) }));

interface LessonPlace {
  /** Step of the page on the route. */
  step: string | undefined;
  /** The stage as the site menu names it. */
  stage: Crumb;
  /** A lesson inside a course; the page of the stage itself stands on the second level. */
  inside: boolean;
}

/** The numbered steps of the intent course are outside the analysis view of the route. */
const stepOf = (id: string | undefined): RouteStep | undefined =>
  [...STEPS, ...STEPS_INTENT].find((step) => step.id === id);

/** The crumb line of a lesson page; the build puts it into the HTML. */
export const renderLessonCrumbs = ({ step, stage, inside }: LessonPlace, home: Crumb): string =>
  renderCrumbs(crumbItems({ home, stage, step: inside ? stepOf(step) : undefined }));

const linkCrumb = (link: Element, label: Element | null = link): Crumb => ({
  label: label?.textContent.trim() ?? '',
  href: link.getAttribute('href') ?? '',
});

/** The stage the menu marks as current: its name and its learning page. */
const menuStage = (nav: HTMLElement, number: string | undefined): Crumb | undefined => {
  if (!number) return undefined;
  const link = nav.querySelector(
    number === '0' ? '.site-stages__prep' : `#menu-stage-${number}-learning`,
  );
  if (!link) return undefined;
  return linkCrumb(link, nav.querySelector(`#menu-stage-${number}`) ?? link.querySelector('b'));
};

/** What the page tells the crumb line: its menu home, stage and step or its section. */
const pageCrumbInput = (doc: Document, nav: HTMLElement, home: HTMLAnchorElement): CrumbInput => {
  const [number, part, mark] = nav.dataset.place?.split(' ') ?? [];
  const section = nav.querySelector('a[data-nav-item][aria-current="location"]');
  return {
    home: linkCrumb(home),
    stage: menuStage(nav, number),
    part: part === 'levels' ? 'levels' : 'learning',
    step: mark === 'location' ? stepOf(doc.body.dataset.stage) : undefined,
    section: section ? linkCrumb(section) : undefined,
    page: titleHead(doc.title) || (doc.querySelector('h1')?.textContent.trim() ?? ''),
  };
};

/** A deck page and the root topbar keep their own line under the menu: no crumbs go there. */
const skipsCrumbs = (nav: HTMLElement): boolean =>
  nav.classList.contains('deck-topbar') || nav.classList.contains('site-topbar--root');

/** A lesson already carries its crumb line after the route strip (renderLessonCrumbs). */
const hasCrumbLine = (nav: HTMLElement): boolean => {
  const next = nav.nextElementSibling;
  if (!next) return false;
  if (next.classList.contains(CRUMBS)) return true;
  return (
    next.classList.contains('course-route') &&
    next.nextElementSibling?.classList.contains(CRUMBS) === true
  );
};

/** The block to put the crumb line in; a reference page already carries its own (renderPageCrumbs). */
const crumbHost = (doc: Document): HTMLElement | null => {
  const host = doc.querySelector<HTMLElement>(
    '.shell, .page-shell, .reference-shell, .stage-maturity, main',
  );
  return host?.firstElementChild?.classList.contains(CRUMBS) === true ? null : host;
};

const placeCrumbs = (host: HTMLElement, nav: HTMLElement, crumbs: string): void => {
  if (host.contains(nav)) nav.insertAdjacentHTML('afterend', crumbs);
  else host.insertAdjacentHTML('afterbegin', crumbs);
};

export const mountCrumbs = (doc: Document): void => {
  const nav = doc.querySelector<HTMLElement>('[data-global-nav]');
  if (!nav) return;
  if (skipsCrumbs(nav)) return;
  if (hasCrumbLine(nav)) return;
  const home = nav.querySelector<HTMLAnchorElement>('[data-global-home]');
  if (!home) return;
  const host = crumbHost(doc);
  if (!host) return;
  placeCrumbs(host, nav, renderCrumbs(crumbItems(pageCrumbInput(doc, nav, home))));
};
