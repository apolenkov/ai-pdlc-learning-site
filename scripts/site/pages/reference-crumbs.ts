import { decodeHtmlEntities } from '../../../docs/pages/sdlc-development/i18n/core.ts';
import { renderPageCrumbs } from '../../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import { navigationLink, placeOfNavigation } from '../navigation/site-navigation-contract.ts';

const REFERENCE_SHELL = /<main\b[^>]*\sclass="reference-shell"[^>]*>/u;

/** Put the crumb line into a reference page: added later by the script, it pushes the page down. */
export const withReferenceCrumbs = (html: string): string => {
  if (!REFERENCE_SHELL.test(html)) return html;
  const nav = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(html)?.[0] ?? '';
  const title = /<title>([^<]*)<\/title>/u.exec(html)?.[1];
  const home = navigationLink(nav, 'data-global-home');
  if (!home || !title) throw new Error('A reference page has no home link or title for its crumbs');
  const section =
    placeOfNavigation(nav) === 'help'
      ? navigationLink(nav, 'data-nav-item="reference"')
      : undefined;
  const crumbs = renderPageCrumbs({ home, section, title: decodeHtmlEntities(title) });
  return html.replace(REFERENCE_SHELL, (shell) => shell + crumbs);
};
