import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import type { TranslationDictionary } from '../core.ts';

const SITE = 'docs/pages/sdlc-development/';

/** Content modules of a lesson, by the stage id in their names. */
const GUIDE_PAGES: Readonly<Record<string, string>> = {
  '0': 'p1-zachem',
  '0a': 'p2-git',
  sdd: 'p3-sdd',
  '1': 's1-git',
  '2': 's2-review',
  '3': 's3-openspec',
  '3-star': 's4-product',
  '4-team': 's4-team',
  '4-new': 's4a-new',
  '4-legacy': 's4b-legacy',
  delivery: 'd1-delivery',
  architecture: 'a1-architecture',
  testing: 't1-testing',
  release: 'r1-release',
  observation: 'o1-observation',
  i1: 'i1-effect',
  i2: 'i2-bounds',
  i3: 'i3-plan',
  i4: 'i4-accept',
};

/** Sources outside the page folders that hold the text of one page. */
const SOURCE_CATALOGS: readonly (readonly [RegExp, string])[] = [
  [/^docs\/pages\/sdlc-development\/course-names\.json$/u, 'guides-index'],
  [/^scripts\/site\/navigation\/course-map\/course-map\.ts$/u, 'guides-index'],
  // The generated lists of lessons are made of the names above.
  [/\/guides\/(?:preparation|index|intent)\/course-map\.html$/u, 'guides-index'],
  [/^docs\/pages\/sdlc-development\/landing\.js$/u, 'index'],
  [/\/examples\/credit-calculator\.ts$/u, 'examples-credit-calculator'],
  [
    /\/guides\/content\/(?:prerequisites|access-preparation|references)\.ts$/u,
    'guides-preparation',
  ],
  [/\/guides\/content\/intent-figure/u, 'guides-p1-zachem'],
  [/^scripts\/help-reference\/role/u, 'roles'],
  [/^scripts\/help-reference\/glossary/u, 'glossary'],
  [/^scripts\/help-reference\/reading/u, 'reading'],
  [/^scripts\/video\//u, 'video-player'],
];

const lessonCatalog = (path: string): string | undefined => {
  const stage = /\/guides\/content\/(?:[^/]+\/)*stage-([^/]+)\.ts$/u.exec(path)?.[1];
  if (stage === undefined) return undefined;
  const id = Object.keys(GUIDE_PAGES)
    .filter((name) => stage === name || stage.startsWith(`${name}-`))
    .sort((a, b) => b.length - a.length)[0];
  return id === undefined ? undefined : `guides-${GUIDE_PAGES[id]}`;
};

/** A page and the folder with its parts: `guides/s1-git.html` and `guides/s1-git/…`. */
const pageCatalog = (path: string): string | undefined => {
  if (!path.startsWith(SITE) || path.endsWith('.css')) return undefined;
  const name = path.slice(SITE.length);
  if (
    /^guides\/(?:assets|content|renderer|examples\/(?!legacy-calculator\/confluence))/u.test(name)
  )
    return undefined;
  const part = /^((?:guides\/|examples\/)?[\w-]+)\/[^/]+$/u.exec(name)?.[1];
  const page =
    part && /^(?:guides|examples|route-strip|i18n|assets)$/u.test(part) ? undefined : part;
  const stem = page ?? /^(.+)\.html$/u.exec(name)?.[1];
  return stem?.replaceAll('/', '-');
};

/** The catalog with the text of a source file; text used by several pages is in `shared`. */
export const sourceCatalog = (path: string): string => {
  const maturity = /^scripts\/maturity-content\/(\w+)\.ts$/u.exec(path)?.[1];
  return (
    SOURCE_CATALOGS.find(([pattern]) => pattern.test(path))?.[1] ??
    lessonCatalog(path) ??
    (maturity ? `${maturity}-maturity-map` : undefined) ??
    pageCatalog(path) ??
    'shared'
  );
};

/**
 * The folders of a locale hold one folder per catalog: the folders of the page path, named by its
 * beginning (`guides/s1-git/`), and the numbered parts inside (`01.json`). A catalog of more than
 * twelve parts keeps them in folders of adjacent parts (`guides/s4-product/09-15/10.json`).
 * The catalog name is the folder path with `/` as `-`, as `sourceCatalog` names a page.
 */
const catalogFiles = (directory: string, name: string): string[] => {
  if (!existsSync(directory)) return [];
  const holdsCatalog = (folders: string[]): boolean => {
    let joined = '';
    for (const folder of folders) {
      joined = joined ? `${joined}-${folder}` : folder;
      if (joined === name) return true;
    }
    return false;
  };
  const found: [part: number, file: string][] = [];
  for (const entry of readdirSync(directory, { recursive: true, encoding: 'utf8' })) {
    const file = entry.replaceAll('\\', '/');
    const folders = file.split('/').slice(0, -1);
    const part = /^(\d+)\.json$/u.exec(file.split('/').pop() ?? '')?.[1];
    if (part !== undefined && holdsCatalog(folders))
      found.push([Number(part), join(directory, file)]);
  }
  return found.sort(([a], [b]) => a - b).map(([, file]) => file);
};

const readPart = (path: string): [string, string][] => {
  const part: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (typeof part !== 'object' || part === null) throw new TypeError(`${path}: not a dictionary`);
  return Object.entries(part).map(([key, value]: [string, unknown]) => {
    if (typeof value !== 'string')
      throw new TypeError(`${path}: no text for ${JSON.stringify(key)}`);
    return [key, value];
  });
};

/** All parts of a catalog, in the order of their numbers, as one dictionary. */
export const loadCatalog = (
  root: string,
  locale: 'ru' | 'he',
  name: string,
): TranslationDictionary => {
  const directory = resolve(root, 'data/i18n', locale);
  const dictionary: Record<string, string> = {};
  const merge = (file: string): void => {
    for (const [key, value] of readPart(file)) {
      if (Object.hasOwn(dictionary, key))
        throw new Error(
          `${locale}/${relative(directory, file)}: the phrase is in two parts: ${JSON.stringify(key)}`,
        );
      dictionary[key] = value;
    }
  };
  catalogFiles(directory, name).forEach(merge);
  return dictionary;
};

/** Whether the locale holds any part of the catalog: only pages with a Hebrew catalog get a Hebrew edition. */
export const hasCatalog = (root: string, locale: 'ru' | 'he', name: string): boolean =>
  catalogFiles(resolve(root, 'data/i18n', locale), name).length > 0;
