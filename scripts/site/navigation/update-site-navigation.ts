import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { buildRoute, routeLabel } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { COURSE_STAGES, placeOfPage } from './course-map/course-stages.ts';
import {
  escapeHtml,
  type NavigationTarget,
  replaceSiteNavigation,
} from './site-navigation-contract.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PAGES = resolve(ROOT, 'docs/pages/sdlc-development');

const HELP_PAGES = new Set([
  'roles.html',
  'glossary.html',
  'reading.html',
  'corporate-resources.html',
]);

const targetOfPage = (page: string): NavigationTarget => {
  if (page === 'index.html') return { landing: true };
  return { place: HELP_PAGES.has(page) ? 'help' : placeOfPage(page) };
};

/** The landing shows each stage as a card; the two links of a card come from the list of stages. */
const withStageLinks = (html: string): string =>
  COURSE_STAGES.reduce((page, { number, learning, levels }) => {
    const card = new RegExp(
      `(<span class="stage__mark" aria-hidden="true">${number}</span>[\\s\\S]*?<p class="stage__links">)[\\s\\S]*?</p>`,
      'u',
    );
    if (!card.test(page)) throw new Error(`The landing has no card of stage ${number}`);
    return page.replace(
      card,
      (_whole, open: string) =>
        `${open}<a href="./${learning}">Learning →</a><a href="./${levels}">Maturity level</a></p>`,
    );
  }, html);

const htmlFiles = async (directory: string): Promise<string[]> =>
  (
    await Promise.all(
      (await readdir(directory, { withFileTypes: true })).map(async (entry) => {
        const path = resolve(directory, entry.name);
        return entry.isDirectory() ? htmlFiles(path) : entry.name.endsWith('.html') ? [path] : [];
      }),
    )
  ).flat();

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

/** Rewrite the shared navigation block of every source page and the stage links of the landing; pages without a menu are skipped. */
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
    const titled = withPageTitle(
      replaceSiteNavigation(
        html,
        deck
          ? { ...target, navClass: 'deck-topbar site-topbar', preservePageActions: true }
          : target,
      ),
      route,
      guides,
    );
    const next = target.landing ? withStageLinks(titled) : titled;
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
