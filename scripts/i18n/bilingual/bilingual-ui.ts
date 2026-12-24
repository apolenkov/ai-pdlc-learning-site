import { posix } from 'node:path';

import { searchButton } from '../../site/search/site-search.ts';
import {
  PRIMARY_LOCALE,
  PUBLIC_BASE_PATH,
  SITE_ORIGIN,
  type SiteLocale,
  SUPPORTED_LOCALES,
} from './bilingual-locales.ts';
const languageSwitch = (
  path: string,
  locale: SiteLocale,
  relativeHome: string,
  choices: readonly (typeof SUPPORTED_LOCALES)[number][] = SUPPORTED_LOCALES,
): string => {
  const label = SUPPORTED_LOCALES.find((item) => item.code === locale)!.label;
  const links = choices
    .map(({ code, nativeLabel }) => {
      const destination = relativeHome.startsWith('/')
        ? path === 'index.html'
          ? `${code}/`
          : `${code}/${path}`
        : posix.relative(
            posix.dirname(`${locale}/${path}`),
            path === 'index.html' ? `${code}/` : `${code}/${path}`,
          ) || './';
      const current = code === locale ? ' aria-current="page"' : '';
      const href = relativeHome.startsWith('/') ? `${relativeHome}${destination}` : destination;
      const routeHref = path === 'index.html' && !href.endsWith('/') ? `${href}/` : href;
      return `<a href="${routeHref}" lang="${code}"${current}>${nativeLabel}</a>`;
    })
    .join('');
  return `<details class="language-switch"><summary>${label}</summary><div role="group" aria-label="${label}">${links}</div></details>`;
};

const fontPreload = (
  assetHome: string,
  file: 'inter-latin.woff2' | 'inter-cyrillic.woff2',
): string =>
  `<link rel="preload" href="${assetHome}fonts/${file}" as="font" type="font/woff2" crossorigin>`;

const fontPreloads = (locale: SiteLocale, assetHome: string): string =>
  locale === 'ru'
    ? fontPreload(assetHome, 'inter-latin.woff2') + fontPreload(assetHome, 'inter-cyrillic.woff2')
    : fontPreload(assetHome, 'inter-latin.woff2');

/** Course pages load the site navigation stylesheet and its course font; downloaded examples keep their own font. */
export const usesCourseFont = (html: string): boolean =>
  /<link\b[^>]*\bdata-site-nav-styles\b/iu.test(html);

export const addLanguageSwitch = (
  html: string,
  path: string,
  locale: SiteLocale,
  relativeHome: string,
  assetHome = relativeHome,
  choices: readonly (typeof SUPPORTED_LOCALES)[number][] = SUPPORTED_LOCALES,
): string => {
  const markup = searchButton(locale) + languageSwitch(path, locale, relativeHome, choices);
  const language = SUPPORTED_LOCALES.find((item) => item.code === locale)!;
  const declared = /<html\b([^>]*)>/iu;
  const withLanguage = html.replace(declared, (_tag, attributes: string) => {
    const attrs = attributes
      .replace(/\s+lang=(?:"[^"]*"|'[^']*')/iu, '')
      .replace(/\s+dir=(?:"[^"]*"|'[^']*')/iu, '');
    return `<html${attrs} lang="${locale}" dir="${language.dir}">`;
  });
  const withSwitch = /class="[^"]*site-topbar/iu.test(withLanguage)
    ? /class="[^"]*deck-topbar/iu.test(withLanguage)
      ? withLanguage.replace(
          /(<div\b[^>]*class="[^"]*site-page-actions[^"]*"[^>]*>)/iu,
          `$1${markup}`,
        )
      : withLanguage.replace(
          /(<div\b[^>]*class="[^"]*site-topbar__identity[^"]*"[^>]*>[\s\S]*?)(<\/div>)/iu,
          `$1${markup}$2`,
        )
    : withLanguage.replace(/(<header\b[^>]*>)/iu, `$1${markup}`);
  // Colour tokens come first on every page: all later stylesheets read them.
  const preloads = usesCourseFont(withLanguage) ? fontPreloads(locale, assetHome) : '';
  const navigationTags = `${preloads}<link rel="stylesheet" href="${assetHome}tokens-base.css"><link rel="stylesheet" href="${assetHome}language-switch.css"><script defer src="${assetHome}language-switch.js"></script><link rel="stylesheet" href="${assetHome}search.css"><script defer src="${assetHome}search.js"></script>`;
  const switched = withSwitch.replace(/<head\b[^>]*>/iu, (head) => `${head}${navigationTags}`);
  return addLanguageMetadata(switched, path, locale, choices);
};

const addLanguageMetadata = (
  html: string,
  path: string,
  locale: SiteLocale,
  availableLocales: readonly (typeof SUPPORTED_LOCALES)[number][],
): string => {
  const urlForLocale = (code: SiteLocale): string => {
    const route = path === 'index.html' ? `${code}/` : `${code}/${path}`;
    return `${SITE_ORIGIN}${PUBLIC_BASE_PATH}${code === PRIMARY_LOCALE && path === 'index.html' ? '' : route}`;
  };
  const primaryUrl = urlForLocale(PRIMARY_LOCALE);
  const canonicalUrl = urlForLocale(locale);
  const alternatives = availableLocales
    .map(({ code }) => `<link rel="alternate" hreflang="${code}" href="${urlForLocale(code)}">`)
    .join('');
  const metadata = `<link rel="canonical" href="${canonicalUrl}">${alternatives}<link rel="alternate" hreflang="x-default" href="${primaryUrl}">`;
  const withAlternates = html.replace('</head>', `${metadata}\n</head>`);
  const openGraphLocale = SUPPORTED_LOCALES.find((item) => item.code === locale)!.ogLocale;
  const withOpenGraph = withAlternates
    .replace(/<meta[^>]*property=["']og:(?:url|locale|locale:alternate)["'][^>]*>/giu, '')
    .replace(
      '</head>',
      `<meta property="og:url" content="${canonicalUrl}">\n<meta property="og:locale" content="${openGraphLocale}">\n</head>`,
    );
  const alternateLocales = availableLocales
    .filter((item) => item.code !== locale)
    .map((item) => `<meta property="og:locale:alternate" content="${item.ogLocale}">`)
    .join('');
  const withAlternatesOpenGraph = withOpenGraph.replace('</head>', `${alternateLocales}\n</head>`);
  return path === 'index.html' && locale === PRIMARY_LOCALE
    ? withAlternatesOpenGraph.replace(
        /(property="og:image"\s+content=")[^"]+/u,
        `$1${SITE_ORIGIN}${PUBLIC_BASE_PATH}og-cover-en.png`,
      )
    : withAlternatesOpenGraph;
};
