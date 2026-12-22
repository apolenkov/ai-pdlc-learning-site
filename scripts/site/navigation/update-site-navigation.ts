import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { buildRoute, routeLabel } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  escapeHtml,
  renderSiteNavigation,
  replaceSiteNavigation,
  type NavigationTarget,
} from './site-navigation-contract.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PAGES = resolve(ROOT, 'docs/pages/sdlc-development');

const NAVIGATION = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u;
const BODY = /<body\b[^>]*>/u;
const SKIP_LINK = /<a\b[^>]*class=["'][^"']*\bskip-link\b[^"']*["'][^>]*>[\s\S]*?<\/a>/u;
const COMMENT = /<!--[\s\S]*?-->/gu;
const BLANK = /^[ \t]*$/u;
const NEWLINE = /^(\r?\n)/u;
const INDENT = /^[ \t]*/u;

/** Pages of the intent course inside its section; the course home is its page. */
const INTENT_PAGES = new Set([
  'guides/i1-effect.html',
  'guides/i2-bounds.html',
  'guides/i3-plan.html',
  'guides/i4-accept.html',
  'intent-maturity-map.html',
]);
const HELP_PAGES = new Set(['roles.html', 'glossary.html', 'corporate-resources.html']);

const targetOfPage = (page: string): NavigationTarget => {
  if (page === 'index.html') return { section: 'analysis', landing: true };
  if (page === 'guides/intent.html') return { section: 'intent', sectionPage: true };
  if (INTENT_PAGES.has(page)) return { section: 'intent' };
  if (page === 'guides/index.html') return { section: 'analysis', sectionPage: true };
  if (HELP_PAGES.has(page)) return { section: 'help' };
  return { section: 'analysis' };
};

const htmlFiles = async (directory: string): Promise<string[]> =>
  (
    await Promise.all(
      (await readdir(directory, { withFileTypes: true })).map(async (entry) => {
        const path = resolve(directory, entry.name);
        return entry.isDirectory() ? htmlFiles(path) : entry.name.endsWith('.html') ? [path] : [];
      }),
    )
  ).flat();

const isDirectBodyChild = (html: string, index: number): boolean => {
  const body = BODY.exec(html);
  if (!body) return false;
  const before = html
    .slice(body.index + body[0].length, index)
    .replaceAll(COMMENT, '')
    .replace(SKIP_LINK, '');
  return before.trim() === '';
};

const lineIndent = (html: string, index: number): string => {
  const lineStart = html.lastIndexOf('\n', index) + 1;
  return INDENT.exec(html.slice(lineStart, index))?.[0] ?? '';
};

const removeNavigation = (html: string, match: RegExpExecArray): string => {
  const lineStart = html.lastIndexOf('\n', match.index) + 1;
  const start =
    lineStart > 0 && BLANK.test(html.slice(lineStart, match.index)) ? lineStart - 1 : match.index;
  return html.slice(0, start) + html.slice(match.index + match[0].length);
};

const insertAfterSkipLink = (html: string, navigation: string): string => {
  const skip = SKIP_LINK.exec(html);
  const body = BODY.exec(html);
  if (!skip) {
    if (!body) throw new Error('Page has no body');
    const at = body.index + body[0].length;
    return html.slice(0, at) + navigation + html.slice(at);
  }
  const at = skip.index + skip[0].length;
  const rest = html.slice(at);
  const newline = NEWLINE.exec(rest);
  if (!newline) return html.slice(0, at) + navigation + rest;
  const indent = lineIndent(html, skip.index);
  const lineEnd = newline[1] ?? '\n';
  return html.slice(0, at) + lineEnd + indent + navigation + rest;
};

const moveNavigation = (html: string, match: RegExpExecArray, navigation: string): string => {
  if (isDirectBodyChild(html, match.index)) {
    return html.slice(0, match.index) + navigation + html.slice(match.index + match[0].length);
  }
  return insertAfterSkipLink(removeNavigation(html, match), navigation);
};

/** Put the menu straight under body, keeping the surrounding markup when it is already there. */
const placeNavigation = (html: string, target: NavigationTarget): string => {
  if (target.preservePageActions) {
    const replaced = replaceSiteNavigation(html, target);
    const match = NAVIGATION.exec(replaced);
    return match ? moveNavigation(replaced, match, match[0]) : replaced;
  }
  const match = NAVIGATION.exec(html);
  if (!match) return html;
  return moveNavigation(html, match, renderSiteNavigation(target));
};

const withPageTitle = (
  html: string,
  route: ReturnType<typeof buildRoute>,
  guides: Record<string, { title: string }>,
): string => {
  const stageId = /<body\b[^>]*data-stage="([^"]+)"/u.exec(html)?.[1];
  const step = route.find((entry) => entry.id === stageId);
  const guide = step ? guides[step.id] : undefined;
  if (!step || !guide) return html;
  const title = escapeHtml(routeLabel({ ...step, title: guide.title }));
  return html
    .replace(/<title>[^]*?<\/title>/u, () => `<title>${title} · AI PDLC Learning</title>`)
    .replace(/(<h1\b[^>]*>)[^]*?<\/h1>/u, (_whole, open: string) => `${open}${title}</h1>`);
};

/** Rewrite the shared navigation block of every source page; pages without one are skipped. */
export const updateSiteNavigation = async (check: boolean): Promise<string[]> => {
  const stale: string[] = [];
  const route = buildRoute(courseNames, {});
  const guides: Record<string, { title: string }> = courseNames.guides;
  for (const file of await htmlFiles(PAGES)) {
    const html = await readFile(file, 'utf8');
    if (!html.includes('data-global-nav')) continue;
    // With «/» separators, as the maps below are keyed: on Windows `relative` returns «guides\index.html».
    const page = relative(PAGES, file).split(sep).join('/');
    const deck = file === resolve(PAGES, 'analytics-process-sdd.html');
    const target = targetOfPage(page);
    const next = withPageTitle(
      placeNavigation(
        html,
        deck
          ? { ...target, navClass: 'deck-topbar site-topbar', preservePageActions: true }
          : target,
      ),
      route,
      guides,
    );
    if (next === html) continue;
    stale.push(file);
    if (!check) await writeFile(file, next, 'utf8');
  }
  return stale;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const stale = await updateSiteNavigation(check);
  process.stdout.write(`${check ? 'Out of date' : 'Updated'}: ${stale.length} page(s)\n`);
  if (check && stale.length > 0) process.exitCode = 1;
}
