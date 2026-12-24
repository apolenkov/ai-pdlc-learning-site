import { copyFile, lstat, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { addFigureFlows } from '../../guides/figures/figure-flow.ts';
import { addBilingualRoutes } from '../../i18n/bilingual/bilingual-routes.ts';
import { importRussianEdition } from '../../i18n/edition/hooks.ts';
import { addHebrewRoutes } from '../../i18n/hebrew/routes.ts';
import { isolateFigurePaths } from '../../i18n/hebrew/text/figure-paths.ts';
import { assertTranslated } from '../../i18n/source-text/untranslated-text.ts';
import { courseNavigationRow } from '../navigation/site-navigation-contract.ts';
import { addNextStepNavigation } from '../pages/course/page-next-step.ts';
import { labelTableCells } from '../pages/course/table-cards.ts';
import { notFoundEntries } from '../pages/not-found-page.ts';
import { indexSite } from '../search/site-search.ts';
import { placeHtml, planCoursePages, type SiteEntry } from './pages/course-pages.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

const contains = (base: string, target: string): boolean => {
  const rel = relative(base, target);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
};

/** Resolve existing parents while preserving suffixes that have not been created yet. */
const physicalPath = async (candidate: string): Promise<string> => {
  let parent = resolve(candidate);
  const suffix: string[] = [];
  for (;;) {
    try {
      return resolve(await realpath(parent), ...suffix);
    } catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'))
        throw error;
      if ((await lstat(parent).catch(() => undefined))?.isSymbolicLink()) throw error;
      suffix.unshift(relative(dirname(parent), parent));
      parent = dirname(parent);
    }
  }
};

const assertNoOutputSymlinks = async (target: string, boundary: string): Promise<void> => {
  for (let component = target; component !== boundary; component = dirname(component)) {
    if (
      (
        await lstat(component).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error;
          return undefined;
        })
      )?.isSymbolicLink()
    )
      throw new Error('Refusing output with a symlink component');
  }
};

/** Recursive deletion is limited to real descendants of dist/, .cache/ or the system temp directory. */
// shortcut: checks are not atomic with rm; isolate output roots before admitting untrusted concurrent writers.
export const assertSafeOutputDir = async (
  outputDir: string,
  root: string = ROOT,
): Promise<string> => {
  const rootDir = resolve(root);
  const target = resolve(rootDir, outputDir);
  const temp = resolve(tmpdir());
  const base = [resolve(rootDir, 'dist'), resolve(rootDir, '.cache'), temp].find((base) =>
    contains(base, target),
  );
  if (!base) {
    throw new Error(
      'Refusing output: it must be inside dist/, .cache/ or the system temp directory',
    );
  }
  await assertNoOutputSymlinks(target, base === temp ? temp : rootDir);
  const physicalTarget = await physicalPath(target);
  const physicalBase =
    base === temp
      ? await realpath(temp)
      : resolve(await realpath(rootDir), relative(rootDir, base));
  if (!contains(physicalBase, physicalTarget))
    throw new Error('Refusing output outside its allowed physical directory');
  return target;
};

const emit = async (outputDir: string, entry: SiteEntry): Promise<void> => {
  const target = resolve(outputDir, entry.path);
  await mkdir(dirname(target), { recursive: true });
  if ('content' in entry) await writeFile(target, entry.content, 'utf8');
  else await copyFile(entry.from, target);
};

type CoursePages = typeof import('./pages/course-pages.ts');
type NextSteps = typeof import('../pages/course/page-next-step.ts');

/** The course in Russian: the same modules, with the text of data/i18n/ru (scripts/i18n/edition/). */
export const planRussianPages = async (): Promise<SiteEntry[]> => {
  const pages = await importRussianEdition<CoursePages>(
    new URL('./pages/course-pages.ts', import.meta.url).href,
  );
  return pages.planCoursePages();
};

const addRussianNextSteps = async (
  entries: readonly SiteEntry[],
  localized: boolean,
): Promise<SiteEntry[]> => {
  const steps = await importRussianEdition<NextSteps>(
    new URL('../pages/course/page-next-step.ts', import.meta.url).href,
  );
  return steps.addNextStepNavigation(entries, ROOT, { locales: ['ru'], localized });
};

const planTranslatedSite = async (): Promise<SiteEntry[]> => {
  const russian = await planRussianPages();
  // The team edition has one language and no language folders.
  if (courseNavigationRow() !== 'public') {
    const site = await addRussianNextSteps(russian, false);
    assertTranslated(site, { ru: '' });
    return site;
  }
  const english = await planCoursePages();
  const bilingual = await addBilingualRoutes(english, russian, ROOT);
  const localized = await addHebrewRoutes(bilingual, english, ROOT, placeHtml);
  const site = addNextStepNavigation(await addRussianNextSteps(localized, true), ROOT);
  assertTranslated(site, { ru: 'ru/', he: 'he/' });
  // One 404.html answers for the whole published site, so it has no copies in the language folders.
  return [...site, ...(await notFoundEntries(ROOT))];
};

/** The sample wiki export keeps the look of the page it imitates, and the deck has its own phone view. */
const OWN_TABLES = /confluence-page\.html$|analytics-process-sdd\.html$/u;

const withFigures = (path: string, html: string): string => {
  const page = addFigureFlows(path.startsWith('he/') ? isolateFigurePaths(html) : html);
  return OWN_TABLES.test(path) ? page : labelTableCells(page);
};

/**
 * Reads the course sources and returns every file of the site; nothing is written, so a missing source fails
 * before any output is touched. The phone view of a diagram is made last, from its translated labels.
 */
export const planLearningSite = async (): Promise<SiteEntry[]> =>
  (await planTranslatedSite()).map((entry) =>
    'content' in entry && entry.path.endsWith('.html')
      ? { ...entry, content: withFigures(entry.path, entry.content) }
      : entry,
  );

/** Build the whole course site into `outputDir`. Sources are only read, never written. */
export const buildLearningSite = async (outputDir: string): Promise<void> => {
  outputDir = await assertSafeOutputDir(outputDir);
  const entries = await planLearningSite();
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  for (const entry of entries) await emit(outputDir, entry);
  await indexSite(outputDir);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outputDir = await assertSafeOutputDir(process.env.PAGES_OUTPUT_DIR || 'dist/site');
  await buildLearningSite(outputDir);
  process.stdout.write(`Course site: ${outputDir}\n`);
  const { buildLearningMedia } = await import('./build-learning-media.ts');
  await buildLearningMedia(outputDir, ROOT);
}
