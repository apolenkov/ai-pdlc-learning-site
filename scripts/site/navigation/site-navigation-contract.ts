import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };

/** Build marker resolved to the relative site root for each page. */
export const PUBLIC_ROOT = '__COURSE_ROOT__';

export type SiteSection = 'analysis' | 'intent' | 'help';
export type NavigationRow = 'public' | 'nested';

export type NavigationTarget = Readonly<{
  section: SiteSection;
  /** True on the section's own page: the item is aria-current="page", not "location". */
  sectionPage?: boolean;
  /** Optional CSS class used by presentation pages. */
  navClass?: string;
  /** Keep page-specific controls (for example slide controls) in the page-actions row. */
  preservePageActions?: boolean;
  /** Which site the page is built for; the public course by default. */
  row?: NavigationRow;
  /** The PDLC home has local navigation and no other page links. */
  landing?: boolean;
}>;

type MenuItemId = 'map' | 'intent' | 'analysis' | 'reference';
type NavigationItem = Readonly<{ id: MenuItemId; label: string; href: string }>;
type CurrentMark = 'page' | 'location';

/*
 * Keep this order: the translation lookup uses the phrase before as context, so
 * Analysis follows Intent and plan and Reference follows Analysis.
 */
type MenuLabel = MenuItemId | 'menu';
const LABELS: Readonly<Record<MenuLabel, string>> = {
  map: 'Map',
  intent: 'Intent and plan',
  analysis: 'Analysis',
  reference: 'Reference',
  menu: 'Menu',
};

/** Text of the shared menu: page dictionaries take only these shared phrases. */
export const MENU_LABELS: readonly string[] = Object.values(LABELS);

const SECTION_ITEM: Readonly<Record<SiteSection, MenuItemId>> = {
  analysis: 'analysis',
  intent: 'intent',
  help: 'reference',
};

const mapRoot = (row: NavigationRow): string =>
  row === 'nested' ? `${PUBLIC_ROOT}../` : PUBLIC_ROOT;

const navigationItems = (target: NavigationTarget): readonly NavigationItem[] => {
  const root = mapRoot(target.row ?? 'public');
  return [
    { id: 'map', label: LABELS.map, href: target.landing ? './' : `${root}#sdlc` },
    { id: 'intent', label: LABELS.intent, href: `${PUBLIC_ROOT}guides/intent.html` },
    { id: 'analysis', label: LABELS.analysis, href: `${PUBLIC_ROOT}guides/index.html` },
    {
      id: 'reference',
      label: LABELS.reference,
      href: target.landing ? '#help' : `${root}#help`,
    },
  ];
};

const currentMark = (id: MenuItemId, target: NavigationTarget): CurrentMark | undefined => {
  if (target.landing) return id === 'map' ? 'page' : undefined;
  if (id !== SECTION_ITEM[target.section]) return undefined;
  return target.sectionPage ? 'page' : 'location';
};

/** The row the build writes: `COURSE_NAV=nested` for a course nested in another site's catalog. */
export const courseNavigationRow = (value = process.env.COURSE_NAV): NavigationRow => {
  if (value === undefined || value === 'public') return 'public';
  if (value === 'nested') return 'nested';
  throw new Error(`COURSE_NAV must be public or nested, not ${value}`);
};

export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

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
   Escape is handled on the nav itself.
   The open menu reserves its measured height (plus the top inset above and
   below, as the nested site nav script does), so the page moves down instead
   of hiding under the menu; closing drops the inline value and the
   stylesheet reserve (or the route strip's own measure) applies again. */
export const NAV_ESCAPE_HANDLER =
  "if(event.key==='Escape'&&this.getAttribute('data-expanded')==='true')" +
  "{this.setAttribute('data-expanded','false');" +
  "document.documentElement.style.removeProperty('--site-nav-reserve');" +
  "var more=this.querySelector('.site-nav-more');" +
  "if(more){more.setAttribute('aria-expanded','false');more.focus()}}";
export const MORE_TOGGLE_HANDLER =
  "var nav=this.closest('nav');" +
  "var open=nav.getAttribute('data-expanded')!=='true';" +
  "nav.setAttribute('data-expanded',open);" +
  "this.setAttribute('aria-expanded',open);" +
  'var root=document.documentElement.style;' +
  "if(open){root.setProperty('--site-nav-reserve',nav.getBoundingClientRect().height+2*(parseFloat(getComputedStyle(nav).top)||0)+'px')}" +
  "else{root.removeProperty('--site-nav-reserve')}";

export const renderSiteNavigation = (target: NavigationTarget): string => {
  const links = navigationItems(target)
    .map((item) => renderLink(item, target))
    .join('');
  const menu = `<button class="site-nav-more" type="button" aria-expanded="false" onclick="${MORE_TOGGLE_HANDLER}">${escapeHtml(LABELS.menu)}</button>`;
  const navClass = target.landing
    ? 'site-topbar site-topbar--root'
    : (target.navClass ?? 'site-topbar');
  return `<nav class="${escapeHtml(navClass)}" data-global-nav data-expanded="false" onkeydown="${NAV_ESCAPE_HANDLER}" aria-label="Main ${courseNames.lifecycleName} navigation"><div class="site-topbar__identity">${links}${menu}</div><div class="site-page-actions"></div></nav>`;
};

const preservePageActions = (html: string, navigation: string): string => {
  const match = html.match(
    /<div\b[^>]*class=["'][^"']*site-page-actions[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/nav>/u,
  );
  if (!match) return navigation;
  const controls = (match[1] ?? '').replace(
    /<span\b[^>]*class=["'][^"']*site-current[^"']*["'][^>]*>[\s\S]*?<\/span>/u,
    '',
  );
  // The deck keeps its slide controls after the generated navigation links.
  return navigation.replace(/<\/div><\/nav>$/u, () => `${controls}</div></nav>`);
};

const pageSectionName = (section: SiteSection): 'analysis' | 'help' =>
  section === 'help' ? 'help' : 'analysis';

/** Replace the canonical global navigation block, preserving the page body. */
export const replaceSiteNavigation = (html: string, target: NavigationTarget): string => {
  const rendered = renderSiteNavigation(target);
  const next = html.replace(/<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u, () =>
    target.preservePageActions ? preservePageActions(html, rendered) : rendered,
  );
  if (!next.includes('data-global-nav')) throw new Error('Navigation not found in HTML');
  // The page section (styles, atmosphere) follows the menu section, so the two cannot drift apart.
  const pageSection = pageSectionName(target.section);
  return next.replace(/(<html\b[^>]*\bdata-section=")[a-z]+"/u, `$1${pageSection}"`);
};

const menuIdOf = (tag: string): MenuItemId | undefined => {
  const id = /data-nav-item="([^"]+)"/u.exec(tag)?.[1];
  return id === 'map' || id === 'intent' || id === 'analysis' || id === 'reference'
    ? id
    : undefined;
};

/** The target of a built navigation block: its current item names the page section and mark. */
const targetOfNavigation = (nav: string, row: NavigationRow): NavigationTarget => {
  const landing = /class="[^"]*\bsite-topbar--root\b/u.test(nav);
  const deck = /^<nav class="[^"]*\bdeck-topbar\b/u.test(nav);
  const anchors = nav.match(/<a\b[^>]*>/gu) ?? [];
  const current = anchors.find(
    (tag) => menuIdOf(tag) !== undefined && /\saria-current="/u.test(tag),
  );
  const id = current === undefined ? undefined : menuIdOf(current);
  const section: SiteSection =
    id === 'intent' ? 'intent' : id === 'reference' ? 'help' : 'analysis';
  const sectionPage = current !== undefined && /\saria-current="page"/u.test(current);
  return {
    section,
    ...(sectionPage ? { sectionPage: true } : {}),
    ...(deck ? { navClass: 'deck-topbar site-topbar', preservePageActions: true } : {}),
    row,
    ...(landing ? { landing: true } : {}),
  };
};

/**
 * Rewrite the built page's menu as `row`. The section, its page mark and the deck controls
 * are read from the page itself, so every page gets the canonical menu of its build.
 */
export const withNavigationRow = (html: string, row: NavigationRow): string => {
  const nav = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(html)?.[0];
  if (!nav) return html;
  const target = targetOfNavigation(nav, row);
  if (target.landing && row !== 'public') return html;
  return replaceSiteNavigation(html, target);
};
