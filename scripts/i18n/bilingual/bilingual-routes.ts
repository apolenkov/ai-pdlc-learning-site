import { readFile } from 'node:fs/promises';
import { dirname, posix } from 'node:path';

import { SEARCH_CSS, searchScript } from '../../site/search/site-search.ts';
import { LANGUAGE_SWITCH_CSS, languageSwitchScript } from './bilingual-language-switch.ts';
import {
  LEGACY_LOCALE,
  PRIMARY_LOCALE,
  PUBLIC_BASE_PATH,
  SITE_ORIGIN,
  type SiteLocale,
  SUPPORTED_LOCALES,
} from './bilingual-locales.ts';
import { addLanguageSwitch } from './bilingual-ui.ts';
export { SUPPORTED_LOCALES } from './bilingual-locales.ts';
import { hasHebrewPage } from '../hebrew/catalogs.ts';

export type SiteEntry = { path: string; content: string } | { path: string; from: string };
/** One file of the course in the source language and in its Russian edition. */
type EditionPair = Readonly<{ english: SiteEntry; russian: SiteEntry }>;

const publicLocalesForPage = (path: string, root: string): (typeof SUPPORTED_LOCALES)[number][] =>
  SUPPORTED_LOCALES.filter(({ code }) => code !== 'he' || hasHebrewPage(path, root));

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
  const legacyPrefix = `${LEGACY_LOCALE}/`;
  const englishPath = path.startsWith(legacyPrefix) ? path.slice(legacyPrefix.length) : path;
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
    /<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z][a-z\d:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/giu,
    (part) => {
      if (part.startsWith('<!--')) return part;
      if (/^<(?:script|style|pre|code|textarea)\b/iu.test(part)) {
        const openTag = /^<[a-z][a-z\d:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/iu.exec(part)?.[0];
        return openTag ? `${rewriteTagUrls(openTag)}${part.slice(openTag.length)}` : part;
      }
      return rewriteTagUrls(part);
    },
  );

const legacyRedirect = (
  target: string,
  outputPath: string,
  locale: SiteLocale = LEGACY_LOCALE,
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

interface LocalizedPages {
  localized: SiteEntry[];
  legacy: SiteEntry;
}

const localizedContentPage = async (
  { english, russian }: EditionPair,
  root: string,
): Promise<LocalizedPages> => {
  const { path } = english;
  const source = await readHtmlEntry(english);
  const home = relativeHomeFor(path);
  const locales = publicLocalesForPage(path, root);
  const page = (html: string, locale: SiteLocale): SiteEntry => ({
    path: `${locale}/${path}`,
    content: addLanguageSwitch(html, path, locale, home, home, locales),
  });
  const rootPage =
    path === 'index.html'
      ? addLanguageSwitch(
          rootEnglishLinks(source),
          path,
          PRIMARY_LOCALE,
          PUBLIC_BASE_PATH,
          `${PUBLIC_BASE_PATH}${PRIMARY_LOCALE}/`,
          locales,
        )
      : legacyRedirect(`${LEGACY_LOCALE}/${path}`, path);
  return {
    localized: [page(await readHtmlEntry(russian), 'ru'), page(source, 'en')],
    legacy: { path, content: rootPage },
  };
};

const localizedRedirectPage = (path: string, source: string): LocalizedPages => {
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
  const route = resolved
    ? `${resolved}${targetIsDirectory ? '/' : ''}${targetFragment}`
    : targetFragment;
  const redirect = (locale: SiteLocale): SiteEntry => ({
    path: `${locale}/${path}`,
    content: legacyRedirect(`${locale}/${route}`, `${locale}/${path}`, locale),
  });
  return {
    legacy: { path, content: legacyRedirect(`${LEGACY_LOCALE}/${route}`, path) },
    localized: [redirect('ru'), redirect('he'), redirect('en')],
  };
};

/**
 * The files next to the pages. Browser scripts follow the language their page is translated from; a
 * document or a drawing without a Hebrew file of its own is the Russian one on Hebrew pages.
 */
const localizedAssets = ({ english, russian }: EditionPair): SiteEntry[] =>
  SUPPORTED_LOCALES.map(({ code }) => {
    const { path } = english;
    const entry = code === 'en' || (code === 'he' && path.endsWith('.js')) ? english : russian;
    return { ...entry, path: `${code}/${path}` };
  });

const retiredHomeRedirects = (path: string): LocalizedPages => ({
  legacy: { path, content: legacyRedirect(`${LEGACY_LOCALE}/`, path) },
  localized: SUPPORTED_LOCALES.map(({ code }) => ({
    path: `${code}/${path}`,
    content: legacyRedirect(`${code}/`, `${code}/${path}`, code),
  })),
});

const localizedPages = async (pair: EditionPair, root: string): Promise<LocalizedPages> => {
  const { path } = pair.english;
  if (path === 'environment-scales.html' || path === 'environment-contours.html')
    return retiredHomeRedirects(path);
  if (!isHtml(path)) return { legacy: pair.russian, localized: localizedAssets(pair) };
  const source = await readHtmlEntry(pair.english);
  const pages = /<meta\s+http-equiv="refresh"/iu.test(source)
    ? localizedRedirectPage(path, source)
    : await localizedContentPage(pair, root);
  const missing = SUPPORTED_LOCALES.map(({ code }) => `${code}/${path}`).filter((localePath) =>
    pages.localized.every((entry) => entry.path !== localePath),
  );
  return {
    legacy: pages.legacy,
    localized: [
      ...pages.localized,
      ...missing.map((localePath) => ({
        path: localePath,
        content: legacyRedirect(`${LEGACY_LOCALE}/${path}`, localePath),
      })),
    ],
  };
};

/** Put both editions into their language folders; an address without a language keeps its old target. */
export const addBilingualRoutes = async (
  english: readonly SiteEntry[],
  russian: readonly SiteEntry[],
  root: string,
): Promise<SiteEntry[]> => {
  const russianByPath = new Map(russian.map((entry) => [entry.path, entry]));
  const pages: LocalizedPages[] = [];
  for (const entry of english) {
    const pair = russianByPath.get(entry.path);
    if (!pair) throw new Error(`The Russian edition has no ${entry.path}`);
    pages.push(await localizedPages({ english: entry, russian: pair }, root));
  }
  const sharedAssets: SiteEntry[] = [
    { path: 'language-switch.css', content: LANGUAGE_SWITCH_CSS },
    { path: 'language-switch.js', content: languageSwitchScript },
    { path: 'search.css', content: SEARCH_CSS },
    { path: 'search.js', content: searchScript },
  ];
  return [
    ...pages.map(({ legacy }) => legacy),
    ...sharedAssets,
    ...pages.flatMap(({ localized }) => localized),
    ...SUPPORTED_LOCALES.flatMap(({ code }) =>
      sharedAssets.map((entry) => ({ ...entry, path: `${code}/${entry.path}` })),
    ),
  ];
};

export const bilingualStaticFiles = (paths: readonly string[]): string[] => [
  ...SUPPORTED_LOCALES.flatMap(({ code }) => paths.map((path) => `${code}/${path}`)),
];
