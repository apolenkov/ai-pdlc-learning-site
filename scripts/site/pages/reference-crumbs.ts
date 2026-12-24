import { decodeHtmlEntities } from '../../../docs/pages/sdlc-development/i18n/core.ts';
import { renderPageCrumbs } from '../../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import { navigationLink, placeOfNavigation } from '../navigation/site-navigation-contract.ts';

const REFERENCE_SHELL = /<main\b[^>]*\sclass="reference-shell"[^>]*>/u;
// The slide deck has no reference shell, but it belongs to the section and keeps
// the same way back as its neighbouring pages (DESIGN-NAVIGATION: path at every width).
const DECK_SHELL = /<main\b[^>]*\sclass="deck"[^>]*>/u;

/** Put the crumb line into a reference page or the slide deck: added later by the
 * script, it pushes the page down, so the build writes the line into the HTML. */
export const withReferenceCrumbs = (html: string): string => {
  const shell = REFERENCE_SHELL.exec(html)?.[0] ?? DECK_SHELL.exec(html)?.[0];
  if (!shell) return html;
  const nav = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(html)?.[0] ?? '';
  const title = /<title>([^<]*)<\/title>/u.exec(html)?.[1];
  const home = navigationLink(nav, 'data-global-home');
  if (!home || !title) throw new Error('A reference page has no home link or title for its crumbs');
  const section =
    placeOfNavigation(nav) === 'help'
      ? navigationLink(nav, 'data-nav-item="reference"')
      : undefined;
  const crumbs = renderPageCrumbs({ home, section, title: decodeHtmlEntities(title) });
  return html.replace(shell, () => shell + crumbs);
};
