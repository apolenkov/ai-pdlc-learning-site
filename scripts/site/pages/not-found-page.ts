// GitHub Pages serves one 404.html for every unknown address of the site, at any depth: it holds the
// text of all three languages and takes every file and link from the site root.
import { resolve } from 'node:path';

import {
  PUBLIC_BASE_PATH,
  type SiteLocale,
  SUPPORTED_LOCALES,
} from '../../i18n/bilingual/bilingual-locales.ts';
import { loadCatalog } from '../../i18n/edition/catalogs.ts';
import { hebrewCatalog } from '../../i18n/hebrew/catalogs.ts';
import { bundleBrowserScript } from '../../lib/bundle-browser-script.ts';
import type { SiteEntry } from '../build/pages/course-pages.ts';
import { escapeHtml } from '../navigation/site-navigation-contract.ts';

const SOURCE = 'docs/pages/sdlc-development';
/** The catalogs of the page text: data/i18n/<language>/not-found-01.json. */
const CATALOG = 'not-found';
/** The only stylesheet of its own; it is published next to the page. */
const OWN_STYLES = 'not-found.css';
const STYLES = [
  'tokens-base.css',
  'site-nav.css',
  'atmosphere.css',
  'help-reference.css',
  'buttons.css',
  OWN_STYLES,
] as const;

/** The navigation stylesheet is marked: it makes this a course page with the course font and controls. */
const styleLink = (name: (typeof STYLES)[number]): string => {
  const marker = name === 'site-nav.css' ? ' data-site-nav-styles' : '';
  return `  <link rel="stylesheet"${marker} href="${PUBLIC_BASE_PATH}${name}">`;
};

type Translate = (phrase: string) => string;

const translator = (root: string, locale: SiteLocale): Translate => {
  if (locale === 'en') return (phrase) => phrase;
  const dictionary =
    locale === 'ru' ? loadCatalog(root, 'ru', CATALOG) : hebrewCatalog(CATALOG, root);
  return (phrase) => {
    const text = dictionary[phrase];
    if (text === undefined) throw new Error(`No ${locale} text for the 404 page: ${phrase}`);
    return escapeHtml(text);
  };
};

const languageBlock = (root: string, { code, dir }: (typeof SUPPORTED_LOCALES)[number]): string => {
  const text = translator(root, code);
  const home = `${PUBLIC_BASE_PATH}${code}/`;
  return `    <section class="reference-intro" lang="${code}" dir="${dir}">
      <p class="reference-kicker">${text('Error 404')}</p>
      <h1>${text('Page not found')}</h1>
      <p>${text('The address has a mistake, or the page has moved.')}</p>
      <div class="not-found__actions"><a class="btn btn--primary" data-continue href="${home}guides/index.html" hidden>${text('Continue')}</a><a class="btn btn--secondary" data-map href="${home}index.html#sdlc">${text('Stage map')}</a></div>
    </section>`;
};

export const renderNotFoundPage = (root: string): string => `<!doctype html>
<html lang="en" data-atmos data-section="help" data-base="${PUBLIC_BASE_PATH}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#f4f1e8">
  <title>Page not found · AI PDLC Learning</title>
  <link rel="icon" href="${PUBLIC_BASE_PATH}favicon.svg" type="image/svg+xml">
  <link rel="preload" href="${PUBLIC_BASE_PATH}fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
${STYLES.map(styleLink).join('\n')}
  <script src="${PUBLIC_BASE_PATH}not-found.js"></script>
</head>
<body class="reference-page">
  <main id="main-content" class="reference-shell not-found">
${SUPPORTED_LOCALES.map((locale) => languageBlock(root, locale)).join('\n')}
  </main>
</body>
</html>
`;

/** The page and its own files; they sit at the root only and have no copies in the language folders. */
export const notFoundEntries = async (root: string): Promise<SiteEntry[]> => [
  { path: '404.html', content: renderNotFoundPage(root) },
  { path: OWN_STYLES, from: resolve(root, SOURCE, OWN_STYLES) },
  {
    path: 'not-found.js',
    content: await bundleBrowserScript(root, resolve(root, SOURCE, 'not-found.ts'), {
      minify: true,
      target: 'es2020',
    }),
  },
];
