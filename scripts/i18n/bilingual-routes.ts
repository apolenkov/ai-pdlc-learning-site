import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dirname, posix } from 'node:path';
import { build } from 'esbuild';

import { examplePagePath } from '../site/pages/example-pages.ts';
import { siteMarkdownLinks } from '../lib/markdown-links.ts';
import { EXAMPLE_MARKDOWN } from '../guides/guide-content.ts';
import { LANGUAGE_SWITCH_CSS, languageSwitchScript } from './bilingual-language-switch.ts';
import { addLanguageSwitch } from './bilingual-ui.ts';
import {
  PRIMARY_LOCALE,
  PUBLIC_BASE_PATH,
  SITE_ORIGIN,
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  type SiteLocale,
} from './bilingual-locales.ts';
export { SUPPORTED_LOCALES } from './bilingual-locales.ts';
import { hasHebrewPage } from './hebrew/catalogs.ts';
import type { TranslationDictionary } from './core.ts';
import { englishDynamicText } from './dynamic-text.ts';
import { loadEnglishDictionary, translateHtml } from './html.ts';
import { translatePage } from './page-dictionary.ts';
import { placeLessonRoute } from '../guides/lesson-page.ts';

export type SiteEntry = { path: string; content: string } | { path: string; from: string };

// A catalog in data/i18n/en is named like in data/i18n/he: <page path, / as ->-<part>.json. The build merges the
// parts in name order. shared-*.json serves several pages.
const CATALOGS_BY_PAGE: Readonly<Record<string, readonly string[]>> = {
  'index.html': ['index-*', 'shared-ui'],
  'guides/index.html': ['guides-index-*', 'shared-ui'],
  'guides/p1-zachem.html': ['guides-p1-zachem-*', 'shared-ui'],
  'roles.html': ['roles-*', 'shared-ui'],
  'glossary.html': ['glossary-*', 'shared-ui'],
  'guides/p4-metarepository.html': ['guides-p4-metarepository-*', 'shared-ui'],
  'guides/examples/legacy-calculator/confluence-page.html': [
    'guides-examples-legacy-calculator-confluence-page-*',
    'shared-ui',
  ],
  'guides/examples/intent-plan/strong-intent.html': [
    'guides-examples-intent-plan-strong-intent-*',
    'shared-ui',
  ],
  'guides/intent.html': ['guides-intent-*', 'shared-ui'],
  'guides/i1-effect.html': ['guides-i1-effect-*', 'shared-ui'],
  'guides/i2-bounds.html': ['guides-i2-bounds-*', 'shared-ui'],
  'guides/i3-plan.html': ['guides-i3-plan-*', 'shared-ui'],
  'guides/i4-accept.html': ['guides-i4-accept-*', 'shared-ui'],
  'examples/credit-calculator.html': ['examples-credit-calculator-*', 'shared-ui'],
  'corporate-resources.html': ['corporate-resources-*', 'shared-ui'],
  'analytics-process-sdd.html': ['analytics-process-sdd-*', 'shared-ui'],
  'harness-levels.html': ['harness-levels-*', 'shared-ui'],
  'intent-maturity-map.html': ['intent-maturity-map-*', 'shared-ui'],
  'architecture-maturity-map.html': ['shared-maturity-01', 'shared-ui'],
  'implementation-maturity-map.html': ['shared-maturity-01', 'shared-maturity-02', 'shared-ui'],
  'testing-maturity-map.html': ['shared-maturity-02', 'shared-maturity-03', 'shared-ui'],
  'release-maturity-map.html': ['shared-maturity-02', 'shared-maturity-03', 'shared-ui'],
  'observation-maturity-map.html': ['shared-maturity-02', 'shared-maturity-03', 'shared-ui'],
  'guides/p2-git.html': ['guides-p2-git-*', 'shared-ui'],
  'guides/p3-sdd.html': ['guides-p3-sdd-*', 'shared-ui'],
  'guides/s1-git.html': ['guides-s1-git-*', 'shared-ui'],
  'guides/s2-review.html': ['guides-s2-review-*', 'shared-ui'],
  'guides/s3-openspec.html': ['guides-s3-openspec-*', 'shared-ui'],
  'guides/s4-product.html': ['guides-s4-product-*', 'shared-ui'],
  'guides/s4a-new.html': ['guides-s4a-new-*', 'shared-ui'],
  'guides/s4b-legacy.html': ['guides-s4b-legacy-*', 'shared-ui'],
  'guides/s4-team.html': ['guides-s4-team-*', 'shared-ui'],
  'guides/d1-delivery.html': ['guides-d1-delivery-*', 'shared-ui'],
  'guides/a1-architecture.html': ['guides-a1-architecture-*', 'shared-ui'],
  'guides/t1-testing.html': ['guides-t1-testing-*', 'shared-ui'],
  'guides/r1-release.html': ['guides-r1-release-*', 'shared-ui'],
  'guides/o1-observation.html': ['guides-o1-observation-*', 'shared-ui'],
};
const CATALOG_DIRECTORY = 'data/i18n/en';
const publicLocalesForPage = (
  path: string,
  root: string,
  authoredEnglish: boolean,
): (typeof SUPPORTED_LOCALES)[number][] =>
  SUPPORTED_LOCALES.filter(
    ({ code }) =>
      code === SOURCE_LOCALE ||
      (code === 'he' && hasHebrewPage(path, root)) ||
      (code === PRIMARY_LOCALE && (authoredEnglish || hasPageTranslation(path, root))),
  );
const catalogsForPage = (path: string, root: string): readonly string[] => {
  const configured =
    CATALOGS_BY_PAGE[path] ??
    (path.startsWith('guides/examples/') ? ['example-pages', 'shared-ui'] : []);
  return configured.flatMap((name) => {
    if (!name.endsWith('*'))
      return existsSync(resolve(root, CATALOG_DIRECTORY, `${name}.json`)) ? [name] : [];
    const prefix = name.slice(0, -1);
    return readdirSync(resolve(root, CATALOG_DIRECTORY))
      .filter((filename) => filename.endsWith('.json') && filename.startsWith(prefix))
      .map((filename) => filename.slice(0, -5));
  });
};
/** Every English entry of a page, from its own catalogs and the shared ones. */
export const englishDictionaryFor = (path: string, root: string): TranslationDictionary =>
  loadEnglishDictionary(catalogsForPage(path, root));
const hasPageTranslation = (path: string, root: string): boolean =>
  catalogsForPage(path, root).some((name) => name !== 'shared-ui');
const translationScriptPath = (path: string): string =>
  `en/course-translations/${path.replace(/\.html$/u, '').replaceAll('/', '-')}.js`;
export const translationScriptFiles = (root: string): string[] =>
  Object.keys(CATALOGS_BY_PAGE)
    .filter((path) => hasPageTranslation(path, root))
    .map(translationScriptPath);
export const translatedPagePaths = (root: string): string[] => [
  ...new Set([
    ...Object.keys(CATALOGS_BY_PAGE).filter((path) => hasPageTranslation(path, root)),
    ...EXAMPLE_MARKDOWN.map((name) => `guides/${examplePagePath(name)}`).filter((path) =>
      existsSync(resolve(root, 'docs/pages/sdlc-development', path.replace(/\.html$/u, '.en.md'))),
    ),
  ]),
];

const isHtml = (path: string): boolean => path.endsWith('.html');

const rewriteRootUrl = (value: string): string => {
  if (/^(?:\/\/|#)/u.test(value)) return value;
  const originalValue = value;
  const isAbsoluteUrl = /^[a-z][a-z\d+.-]*:/iu.test(value);
  let absoluteOrigin = '';
  if (isAbsoluteUrl) {
    try {
      const absolute = new URL(value);
      if (absolute.origin !== SITE_ORIGIN) return value;
      absoluteOrigin = absolute.origin;
      value = `${absolute.pathname}${absolute.search}${absolute.hash}`;
    } catch {
      return value;
    }
  }
  const separator = value.search(/[?#]/u);
  const rawPath = separator < 0 ? value : value.slice(0, separator);
  const suffix = separator < 0 ? '' : value.slice(separator);
  const projectBase = PUBLIC_BASE_PATH.replace(/\/$/u, '');
  const isProjectPath = rawPath === projectBase || rawPath.startsWith(`${projectBase}/`);
  if (absoluteOrigin && !isProjectPath) return originalValue;
  const path = isProjectPath
    ? rawPath.slice(projectBase.length).replace(/^\/+/, '')
    : rawPath.replace(/^\//u, '').replace(/^\.\//u, '');
  if (path.startsWith('../')) return value;
  if (path.startsWith(`${PRIMARY_LOCALE}/`))
    return `${absoluteOrigin}${PUBLIC_BASE_PATH}${path}${suffix}`;
  const sourceLocalePrefix = `${SOURCE_LOCALE}/`;
  const englishPath = path.startsWith(sourceLocalePrefix)
    ? path.slice(sourceLocalePrefix.length)
    : path;
  if (!path) {
    const isRoot = ['', '/', './', PUBLIC_BASE_PATH, projectBase].includes(rawPath);
    return isRoot ? `${absoluteOrigin}${PUBLIC_BASE_PATH}${suffix}` : value;
  }
  return `${absoluteOrigin}${PUBLIC_BASE_PATH}${PRIMARY_LOCALE}/${englishPath}${suffix}`;
};

const rewriteSrcset = (value: string): string =>
  value.trimStart().startsWith('data:')
    ? value
    : value.replace(
        /(^|,)\s*([^\s,]+)([^,]*)/gu,
        (_match, separator: string, url: string, rest: string) =>
          `${separator}${separator && rest ? ' ' : ''}${rewriteRootUrl(url)}${rest}`,
      );

const rewriteTagUrls = (tag: string): string =>
  tag.replace(
    /(\s)(href|src|poster|srcset|imagesrcset)(\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/giu,
    (
      _match,
      space: string,
      attribute: string,
      equals: string,
      double?: string,
      single?: string,
      bare?: string,
    ) => {
      const value = double ?? single ?? bare ?? '';
      const quote = double !== undefined ? '"' : single !== undefined ? "'" : '';
      const rewrittenValue = /^(?:srcset|imagesrcset)$/iu.test(attribute)
        ? rewriteSrcset(value)
        : rewriteRootUrl(value);
      return `${space}${attribute}${equals}${quote}${rewrittenValue}${quote}`;
    },
  );

const rootEnglishLinks = (html: string): string =>
  html.replace(
    /<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b(?:[^>"']+|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z][a-z\d:-]*(?:[^>"']+|"[^"]*"|'[^']*')*>/giu,
    (part) => {
      if (part.startsWith('<!--')) return part;
      if (/^<(?:script|style|pre|code|textarea)\b/iu.test(part)) {
        const openTag = /^<[a-z][a-z\d:-]*(?:[^>"']+|"[^"]*"|'[^']*')*>/iu.exec(part)?.[0];
        return openTag ? `${rewriteTagUrls(openTag)}${part.slice(openTag.length)}` : part;
      }
      return rewriteTagUrls(part);
    },
  );

const legacyRedirect = (
  target: string,
  outputPath: string,
  locale: SiteLocale = SOURCE_LOCALE,
): string => {
  const [rawPath = '', fragment] = target.split('#', 2);
  const normalized = posix.normalize(rawPath.replace(/^\//u, '')).replace(/\/$/u, '');
  const isDirectory =
    rawPath.endsWith('/') || SUPPORTED_LOCALES.some(({ code }) => code === normalized);
  const suffix = (isDirectory ? '/' : '') + (fragment ? `#${fragment}` : '');
  const relativePath = posix.relative(posix.dirname(outputPath), normalized) || '.';
  const redirect = relativePath + suffix;
  const canonical = `${SITE_ORIGIN}${PUBLIC_BASE_PATH}${normalized}${suffix}`;
  const { dir, redirectTitle, redirectLabel, redirectHomeLabel } = SUPPORTED_LOCALES.find(
    ({ code }) => code === locale,
  )!;
  return `<!doctype html>\n<html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${redirect}"><link rel="canonical" href="${canonical}"><title>${redirectTitle} · AI PDLC Learning</title><script>const target=new URL(${JSON.stringify(redirect)},location.href);target.search=location.search;if(location.hash)target.hash=location.hash;location.replace(target.href);</script></head><body><p><a href="${redirect}">${normalized === locale ? redirectHomeLabel : redirectLabel}</a></p></body></html>\n`;
};

const relativeHomeFor = (path: string): string => '../'.repeat(path.split('/').length - 1);

const readHtmlEntry = (entry: SiteEntry): Promise<string> =>
  'content' in entry ? Promise.resolve(entry.content) : readFile(entry.from, 'utf8');

const authoredEnglishFor = async (
  entry: SiteEntry,
  path: string,
  englishSources: ReadonlyMap<string, string>,
): Promise<string | undefined> => {
  const authored = englishSources.get(path);
  if (authored) return authored;
  if (!('from' in entry)) return undefined;
  const alternate = entry.from.replace(/\.html$/u, '.en.html');
  return existsSync(alternate) ? readFile(alternate, 'utf8') : undefined;
};

const localizedContentPage = async (
  entry: SiteEntry,
  root: string,
  englishSources: ReadonlyMap<string, string>,
): Promise<{ localized: SiteEntry[]; legacy: SiteEntry }> => {
  const { path } = entry;
  const source = await readHtmlEntry(entry);
  const catalogs = catalogsForPage(path, root);
  const hasCatalog = catalogs.some((name) => name !== 'shared-ui');
  const dictionary = englishDictionaryFor(path, root);
  const authoredEnglish = await authoredEnglishFor(entry, path, englishSources);
  const translated = hasCatalog || authoredEnglish !== undefined;
  const relativeHome = relativeHomeFor(path);
  const publicLocales = publicLocalesForPage(path, root, authoredEnglish !== undefined);
  const russian =
    publicLocales.length > 1
      ? addLanguageSwitch(
          source,
          path,
          SOURCE_LOCALE,
          relativeHome,
          false,
          relativeHome,
          publicLocales,
        )
      : source;
  const localized: SiteEntry[] = [{ path: `ru/${path}`, content: russian }];

  if (translated) {
    const page = authoredEnglish
      ? {
          html: translateHtml(authoredEnglish, 'en', loadEnglishDictionary(['shared-ui'])),
          dictionary,
        }
      : await translatePage(source, 'en', dictionary, englishDynamicText);
    const english = addLanguageSwitch(
      placeLessonRoute(page.html, 'en', dictionary),
      path,
      PRIMARY_LOCALE,
      relativeHome,
      hasCatalog,
      relativeHome,
      publicLocales,
    );
    localized.push({ path: `en/${path}`, content: english });
    if (hasCatalog)
      localized.push({
        path: translationScriptPath(path),
        content: `window.courseEnglishDictionary=Object.freeze(${JSON.stringify(page.dictionary).replace(/</gu, '\\u003c')});`,
      });
  } else {
    localized.push({ path: `en/${path}`, content: legacyRedirect(`ru/${path}`, `en/${path}`) });
  }

  const rootPage =
    path === 'index.html'
      ? addLanguageSwitch(
          rootEnglishLinks(translateHtml(source, 'en', dictionary)),
          path,
          PRIMARY_LOCALE,
          PUBLIC_BASE_PATH,
          hasCatalog,
          `${PUBLIC_BASE_PATH}en/`,
          publicLocales,
        )
      : legacyRedirect(`ru/${path}`, path);
  return { localized, legacy: { path, content: rootPage } };
};

const localizedRedirectPage = (
  entry: SiteEntry,
  source: string,
  root: string,
  englishSources: ReadonlyMap<string, string>,
): { localized: SiteEntry[]; legacy: SiteEntry } => {
  const { path } = entry;
  const redirectTarget = /http-equiv="refresh"\s+content="0;url=([^"]+)"/iu.exec(source)?.[1];
  const targetValue = redirectTarget?.split(/[?#]/u)[0] ?? '';
  const targetIsDirectory =
    /(?:^|\/)(?:\.{1,2})\/?$/u.test(targetValue) || targetValue.endsWith('/');
  const targetPath = redirectTarget
    ? posix.normalize(posix.join(dirname(path), targetValue)).replace(/\/+$/u, '')
    : '';
  const targetFragment = redirectTarget?.includes('#')
    ? `#${redirectTarget.split('#').at(-1)}`
    : '';
  const resolved =
    !targetPath || targetPath === '.' || targetPath === '..' || targetPath.startsWith('../')
      ? ''
      : targetPath;
  const lookupPath = targetIsDirectory ? `${resolved ? `${resolved}/` : ''}index.html` : resolved;
  const locale =
    !resolved || hasPageTranslation(lookupPath, root) || englishSources.has(lookupPath)
      ? PRIMARY_LOCALE
      : SOURCE_LOCALE;
  const route = resolved
    ? `${resolved}${targetIsDirectory ? '/' : ''}${targetFragment}`
    : targetFragment;
  const russianTarget = `ru/${route}`;
  const englishTarget = `${locale}/${route}`;
  return {
    legacy: { path, content: legacyRedirect(russianTarget, path) },
    localized: [
      { path: `ru/${path}`, content: legacyRedirect(russianTarget, `ru/${path}`) },
      { path: `he/${path}`, content: legacyRedirect(`he/${route}`, `he/${path}`, 'he') },
      {
        path: `en/${path}`,
        content: legacyRedirect(englishTarget, `en/${path}`, locale),
      },
    ],
  };
};

/** English Markdown is served as `X.md`, so its links to `Y.en.md` name `Y.md` on the site. */
const siteText = (path: string, text: string): string =>
  path.endsWith('.md') ? siteMarkdownLinks(text) : text;

const localizedAssetPage = (
  entry: SiteEntry,
  root: string,
  englishAssets: ReadonlyMap<string, string>,
): SiteEntry[] => {
  const { path } = entry;
  const sourcePath =
    'from' in entry ? entry.from : resolve(root, 'docs/pages/sdlc-development', path);
  const extension = path.slice(path.lastIndexOf('.'));
  const alternate = sourcePath.slice(0, -extension.length) + `.en${extension}`;
  return SUPPORTED_LOCALES.map(({ code }) =>
    code === PRIMARY_LOCALE && englishAssets.has(path)
      ? { path: `${code}/${path}`, content: siteText(path, englishAssets.get(path)!) }
      : code === PRIMARY_LOCALE && existsSync(alternate)
        ? extension === '.md'
          ? { path: `${code}/${path}`, content: siteText(path, readFileSync(alternate, 'utf8')) }
          : { path: `${code}/${path}`, from: alternate }
        : { ...entry, path: `${code}/${path}` },
  );
};

export const addBilingualRoutes = async (
  entries: SiteEntry[],
  root: string,
  englishSources: ReadonlyMap<string, string> = new Map(),
  englishAssets: ReadonlyMap<string, string> = new Map(),
): Promise<SiteEntry[]> => {
  const localized: SiteEntry[] = [];
  const legacy: SiteEntry[] = [];

  for (const entry of entries) {
    const { path } = entry;
    if (path === 'environment-scales.html' || path === 'environment-contours.html') {
      legacy.push({
        path,
        content: legacyRedirect(`${SOURCE_LOCALE}/`, path),
      });
      localized.push(
        {
          path: `en/${path}`,
          content: legacyRedirect(`${PRIMARY_LOCALE}/`, `en/${path}`, PRIMARY_LOCALE),
        },
        { path: `ru/${path}`, content: legacyRedirect(`${SOURCE_LOCALE}/`, `ru/${path}`) },
        { path: `he/${path}`, content: legacyRedirect('he/', `he/${path}`, 'he') },
      );
      continue;
    }
    if (!isHtml(path)) {
      legacy.push(entry);
      localized.push(...localizedAssetPage(entry, root, englishAssets));
      continue;
    }

    const source = await readHtmlEntry(entry);
    const routes = /<meta\s+http-equiv="refresh"/iu.test(source)
      ? localizedRedirectPage(entry, source, root, englishSources)
      : await localizedContentPage(entry, root, englishSources);
    for (const locale of SUPPORTED_LOCALES) {
      const localePath = `${locale.code}/${path}`;
      if (routes.localized.some((item) => item.path === localePath)) continue;
      routes.localized.push({
        path: localePath,
        content: legacyRedirect(`${SOURCE_LOCALE}/${path}`, localePath),
      });
    }
    localized.push(...routes.localized);
    legacy.push(routes.legacy);
  }

  const runtimeBuild = await build({
    entryPoints: [resolve(root, 'scripts/i18n/runtime-entry.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    write: false,
    legalComments: 'none',
  });
  const sharedAssets: SiteEntry[] = [
    { path: 'language-switch.css', content: LANGUAGE_SWITCH_CSS },
    { path: 'language-switch.js', content: languageSwitchScript },
    { path: 'runtime-translator.js', content: runtimeBuild.outputFiles[0]!.text },
  ];
  return [
    ...legacy,
    ...sharedAssets,
    ...localized,
    ...SUPPORTED_LOCALES.flatMap(({ code }) =>
      sharedAssets.map((entry) => ({ ...entry, path: `${code}/${entry.path}` })),
    ),
  ];
};

export const bilingualStaticFiles = (paths: readonly string[]): string[] => [
  ...SUPPORTED_LOCALES.flatMap(({ code }) => paths.map((path) => `${code}/${path}`)),
];
