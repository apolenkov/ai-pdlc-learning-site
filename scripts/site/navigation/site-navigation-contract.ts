import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { decodeHtmlEntities } from '../../../docs/pages/sdlc-development/i18n/core.ts';
import type { StagePlace } from './course-map/course-stages.ts';
import { escapeHtml, PUBLIC_ROOT } from './navigation-html.ts';
import {
  parsePlaceMark,
  placeMark,
  renderPartSwitch,
  renderStageAside,
  renderStagesMenu,
  STAGES_MENU_LABELS,
} from './stages-menu.ts';

export { escapeHtml, PUBLIC_ROOT };

/** What a page is in the menu: a part of a stage, the reference section or nothing. */
export type MenuPlace = StagePlace | 'help';
export type NavigationRow = 'public' | 'nested';

export type NavigationTarget = Readonly<{
  /** Pages outside the stages and the reference (examples, the deck) have no current item. */
  place?: MenuPlace | undefined;
  /** Optional CSS class used by presentation pages. */
  navClass?: string;
  /** Keep page-specific controls (for example slide controls) in the page-actions row. */
  preservePageActions?: boolean;
  /** Which site the page is built for; the public course by default. */
  row?: NavigationRow;
  /** The PDLC home has local navigation and no other page links. */
  landing?: boolean;
}>;

type MenuItemId = 'map' | 'reference';
type NavigationItem = Readonly<{ id: MenuItemId; label: string; href: string }>;
type CurrentMark = 'page' | 'location';

/* Keep this order: the translation lookup uses the phrase before as context. */
type MenuLabel = MenuItemId | 'menu';
const LABELS: Readonly<Record<MenuLabel, string>> = {
  map: 'Map',
  reference: 'Reference',
  menu: 'Menu',
};

/** Text of the shared menu: page dictionaries take only these shared phrases. */
export const MENU_LABELS: readonly string[] = [...Object.values(LABELS), ...STAGES_MENU_LABELS];

const mapRoot = (row: NavigationRow): string =>
  row === 'nested' ? `${PUBLIC_ROOT}../` : PUBLIC_ROOT;

const navigationItems = (
  target: NavigationTarget,
): Readonly<Record<MenuItemId, NavigationItem>> => {
  const root = mapRoot(target.row ?? 'public');
  return {
    map: { id: 'map', label: LABELS.map, href: target.landing ? './' : `${root}#sdlc` },
    reference: {
      id: 'reference',
      label: LABELS.reference,
      href: target.landing ? '#help' : `${root}#help`,
    },
  };
};

const currentMark = (id: MenuItemId, target: NavigationTarget): CurrentMark | undefined => {
  if (target.landing) return id === 'map' ? 'page' : undefined;
  return id === 'reference' && target.place === 'help' ? 'location' : undefined;
};

const stagePlace = ({ place, landing }: NavigationTarget): StagePlace | undefined =>
  landing || place === 'help' ? undefined : place;

const navigationPlace = ({ place, landing }: NavigationTarget): string => {
  if (landing || place === undefined) return '';
  return ` data-place="${place === 'help' ? place : placeMark(place)}"`;
};

/** The row the build writes: `COURSE_NAV=nested` for a course nested in another site's catalog. */
export const courseNavigationRow = (value = process.env.COURSE_NAV): NavigationRow => {
  if (value === undefined || value === 'public') return 'public';
  if (value === 'nested') return 'nested';
  throw new Error(`COURSE_NAV must be public or nested, not ${value}`);
};

const renderLink = (item: NavigationItem, target: NavigationTarget): string => {
  const isMap = item.id === 'map';
  const mark = currentMark(item.id, target);
  const marker = isMap ? ' data-global-home data-home-link' : '';
  const current = mark === undefined ? '' : ` aria-current="${mark}"`;
  return `<a class="${isMap ? 'site-home' : 'site-global-link'}"${marker} data-nav-item="${item.id}" href="${escapeHtml(item.href)}"${current}>${escapeHtml(item.label)}</a>`;
};

/* The disclosure stays handler-local (no <script> block): re-running
   site-nav:update replaces the <nav> element, so an extra script node
   would duplicate on every run. <button> is natively keyboard-operable;
   Escape is handled on the nav itself. */
export const NAV_ESCAPE_HANDLER =
  "if(event.key==='Escape'&&this.getAttribute('data-expanded')==='true')" +
  "{this.setAttribute('data-expanded','false');" +
  "var more=this.querySelector('.site-nav-more');" +
  "if(more){more.setAttribute('aria-expanded','false');more.focus()}}";
export const MORE_TOGGLE_HANDLER =
  "var nav=this.closest('nav');" +
  "var open=nav.getAttribute('data-expanded')!=='true';" +
  "nav.setAttribute('data-expanded',open);" +
  "this.setAttribute('aria-expanded',open)";

export const renderSiteNavigation = (target: NavigationTarget): string => {
  const items = navigationItems(target);
  const links = [
    renderLink(items.map, target),
    renderStagesMenu(stagePlace(target)),
    renderLink(items.reference, target),
  ].join('');
  const menu = `<button class="site-nav-more" type="button" aria-expanded="false" onclick="${MORE_TOGGLE_HANDLER}">${escapeHtml(LABELS.menu)}</button>`;
  const navClass = target.landing
    ? 'site-topbar site-topbar--root'
    : (target.navClass ?? 'site-topbar');
  return `<nav class="${escapeHtml(navClass)}" data-global-nav${navigationPlace(target)} data-expanded="false" onkeydown="${NAV_ESCAPE_HANDLER}" aria-label="Main ${courseNames.lifecycleName} navigation"><div class="site-topbar__identity">${links}${menu}</div><div class="site-page-actions"></div></nav>`;
};

const preservePageActions = (html: string, navigation: string): string => {
  const match =
    /<div\b[^>]*class=["'][^"']*site-page-actions[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/nav>/u.exec(
      html,
    );
  if (!match) return navigation;
  const controls = (match[1] ?? '').replace(
    /<span\b[^>]*class=["'][^"']*site-current[^"']*["'][^>]*>[\s\S]*?<\/span>/u,
    '',
  );
  // The deck keeps its slide controls after the generated navigation links.
  return navigation.replace(/<\/div><\/nav>$/u, () => `${controls}</div></nav>`);
};

/** Replace the canonical global navigation block, preserving the page body. */
export const replaceSiteNavigation = (html: string, target: NavigationTarget): string => {
  const rendered = renderSiteNavigation(target);
  const next = html.replace(/<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u, () =>
    target.preservePageActions ? preservePageActions(html, rendered) : rendered,
  );
  if (!next.includes('data-global-nav')) throw new Error('Navigation not found in HTML');
  // The page section follows the menu, so the two cannot drift apart.
  const pageSection = target.place === 'help' ? 'help' : 'analysis';
  return next.replace(/(<html\b[^>]*\bdata-section=")[a-z]+"/u, `$1${pageSection}"`);
};

/** The place a built menu names; the crumb line of the build reads the same mark. */
export const placeOfNavigation = (nav: string): MenuPlace | undefined => {
  const value = /^<nav\b[^>]*\sdata-place="([^"]*)"/u.exec(nav)?.[1];
  return value === 'help' ? value : parsePlaceMark(value ?? '');
};

/** A link of a built menu by its attribute. */
export const navigationLink = (
  nav: string,
  attribute: string,
): { label: string; href: string } | undefined => {
  const link = new RegExp(`<a\\b[^>]*\\s${attribute}[^>]*\\shref="([^"]*)"[^>]*>([^<]*)</a>`, 'u');
  const [, href, text] = link.exec(nav) ?? [];
  return href === undefined || text === undefined
    ? undefined
    : { label: decodeHtmlEntities(text).trim(), href };
};

/** The target of a built navigation block. */
const targetOfNavigation = (nav: string, row: NavigationRow): NavigationTarget => ({
  place: placeOfNavigation(nav),
  ...(/^<nav class="[^"]*\bdeck-topbar\b/u.test(nav)
    ? { navClass: 'deck-topbar site-topbar', preservePageActions: true }
    : {}),
  row,
  ...(/^<nav class="[^"]*\bsite-topbar--root\b/u.test(nav) ? { landing: true } : {}),
});

/**
 * Rewrite the built page's menu as `row`. Its place in the menu and the deck controls
 * are read from the page itself, so every page gets the canonical menu of its build.
 */
export const withNavigationRow = (html: string, row: NavigationRow): string => {
  const nav = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(html)?.[0];
  if (!nav) return html;
  const target = targetOfNavigation(nav, row);
  if (target.landing && row !== 'public') return html;
  return replaceSiteNavigation(html, target);
};

/** The first block of a stage page: the switch stands on top of it, above the heading. */
const PAGE_HOST = /<div class="(?:shell|page-shell|stage-maturity)(?: [^"]*)?">/u;

/** Put the switch between the two parts of a stage on each page of that stage. */
export const withPartSwitch = (html: string): string => {
  const place = placeOfNavigation(/<nav\b[^>]*data-global-nav[^>]*>/u.exec(html)?.[0] ?? '');
  const parts = place === 'help' ? '' : renderPartSwitch(place);
  if (!parts) return html;
  if (!PAGE_HOST.test(html)) throw new Error('A stage page has no block for its part switch');
  return html.replace(PAGE_HOST, (host) => host + parts);
};

/** The pages with a list of lessons: their heading and list, as the page source writes them. */
const STAGE_PAGE = /<body\b[^>]*\sclass="route-page"/u;
const STAGE_PAGE_BODY = /<header class="head">[\s\S]*<\/main>/u;

/** Stand the list of stages beside the page of a stage. */
export const withStageAside = (html: string): string => {
  if (!STAGE_PAGE.test(html)) return html;
  const place = placeOfNavigation(/<nav\b[^>]*data-global-nav[^>]*>/u.exec(html)?.[0] ?? '');
  if (place === 'help' || !STAGE_PAGE_BODY.test(html))
    throw new Error('A page with a list of lessons has no stage or no heading and list');
  return html.replace(
    STAGE_PAGE_BODY,
    (body) =>
      `<div class="stage-grid">${renderStageAside(place)}<div class="stage-body">${body}</div></div>`,
  );
};
