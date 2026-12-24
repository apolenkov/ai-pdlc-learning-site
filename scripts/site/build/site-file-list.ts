import { resolve } from 'node:path';

import {
  EXAMPLE_MARKDOWN,
  PUBLIC_GUIDE_BINARY_ASSETS,
  PUBLIC_GUIDE_DOCUMENT_ASSETS,
} from '../../guides/guide-content.ts';
import { bilingualStaticFiles, SUPPORTED_LOCALES } from '../../i18n/bilingual/bilingual-routes.ts';
import { hasHebrewPage } from '../../i18n/hebrew/catalogs.ts';
import { examplePagePath } from '../pages/examples/example-pages.ts';
import { LEARNING_ENHANCEMENT_PARTS } from './learning-enhancements-css.ts';
import { pageOutputPaths, pageRedirects } from './pages/pages-route-manifest.ts';

/** Static files the build copies next to the pages; the guide assets are added by the lists in `SITE_FILE_LIST`. */
const runtimeAssets = [
  'atmosphere-contours.svg',
  'atmosphere.css',
  'course-motion.css',
  'route-strip.css',
  'course-motion.js',
  'map-progress.js',
  'glossary-filter.js',
  'examples/credit-calculator.js',
  'favicon.ico',
  'favicon.svg',
  'og-cover.png',
  'og-cover-en.png',
  'language-switch.css',
  'language-switch.js',
  'search.css',
  'search.js',
  'corporate-resources.css',
  'harness-levels.css',
  'stage-maturity.css',
  'harness-levels-bpmn.png',
  'guides/guide.css',
  'guides/metarepository.css',
  'guides/course-home.css',
  'guides/learning-enhancements.css',
  'guides/progress-panel.css',
  'help-reference.css',
  'glossary.css',
  'landing.css',
  'landing.js',
  'analytics-deck-base.css',
  'analytics-deck-stages.css',
  'analytics-deck-layout.css',
  'analytics-deck-process.css',
  'analytics-deck-responsive.css',
  'analytics-deck-viewport.css',
  'analytics-process-sdd.css',
  ...LEARNING_ENHANCEMENT_PARTS.map((part) => `guides/learning-enhancements/${part}`),
  'tokens-base.css',
  'buttons.css',
  'site-nav-frame.css',
  'site-nav-phone.css',
  'site-nav-stages.css',
  'site-nav.css',
  'next-step.css',
  'fonts/inter-latin.woff2',
  'fonts/inter-cyrillic.woff2',
  'fonts/LICENSE-Inter-OFL.txt',
] as const;

/** Every file of the built site except the stubs of the retired pages: the build test compares the output with it. */
const rootSiteFiles = [
  ...pageOutputPaths,
  ...pageRedirects.map(({ outputPath }) => outputPath),
  ...runtimeAssets,
  'guides/guide-data.js',
  ...PUBLIC_GUIDE_BINARY_ASSETS.map((asset) => `guides/${asset}`),
  ...PUBLIC_GUIDE_DOCUMENT_ASSETS.map((asset) => `guides/${asset}`),
  ...EXAMPLE_MARKDOWN.map((asset) => `guides/${examplePagePath(asset)}`),
] as const;

/** Published files include a complete asset mirror for each locale. Retired route stubs are asserted separately. */
export const SITE_FILE_LIST = [
  '404.html',
  'not-found.css',
  'not-found.js',
  'he/hebrew-runtime.js',
  'he/hebrew.css',
  ...rootSiteFiles
    .filter(
      (path) =>
        path.endsWith('.html') && hasHebrewPage(path, resolve(import.meta.dirname, '../../..')),
    )
    .map((path) => 'he/course-translations/' + path.replace(/\.html$/u, '.js')),
  ...rootSiteFiles,
  ...bilingualStaticFiles(rootSiteFiles),
  ...SUPPORTED_LOCALES.flatMap(({ code }) => [
    `${code}/environment-scales.html`,
    `${code}/environment-contours.html`,
  ]),
] as const;
