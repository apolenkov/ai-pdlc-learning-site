import { createHash } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  readMetarepositoryGuide,
  readMetarepositoryMarkdown,
} from '../../../guides/build-metarepository-guide.ts';
import {
  EXAMPLE_MARKDOWN,
  PUBLIC_GUIDE_BINARY_ASSETS,
  PUBLIC_GUIDE_DOCUMENT_ASSETS,
  readGuideScript,
} from '../../../guides/guide-content.ts';
import { fillLessonPage, placeLessonRoute } from '../../../guides/lesson-page.ts';
import { editionFile } from '../../../i18n/edition-file.ts';
import { bundleBrowserScript } from '../../../lib/bundle-browser-script.ts';
import { siteMarkdownLinks } from '../../../lib/markdown-links.ts';
import { resolveCourseNames } from '../../navigation/course-names/course-names.ts';
import {
  courseNavigationRow,
  MORE_TOGGLE_HANDLER,
  NAV_ESCAPE_HANDLER,
  PUBLIC_ROOT,
  withNavigationRow,
  withPartSwitch,
  withStageAside,
} from '../../navigation/site-navigation-contract.ts';
import { renderStageMaturityPages } from '../../pages/course/stage-maturity-pages.ts';
import { examplePagePath, renderExamplePage } from '../../pages/examples/example-pages.ts';
import { withReferenceCrumbs } from '../../pages/reference-crumbs.ts';
import { addSocialPreview } from '../../pages/social-preview.ts';
import { LEARNING_ENHANCEMENT_PARTS, readLandingCss } from '../learning-enhancements-css.ts';
import { readPageSource } from './page-parts.ts';
import { pageRedirects, retiredHome, retiredPageRedirects } from './pages-route-manifest.ts';

/*
 * The pages and files of the course in one language. The English sources are the main ones; the build
 * loads this module a second time as the Russian edition (scripts/i18n/edition/).
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const SOURCE = 'docs/pages/sdlc-development';
const GUIDES = `${SOURCE}/guides`;

/** One file of the built site: text content, or a source file to copy as-is. */
export type SiteEntry = { path: string; content: string } | { path: string; from: string };

export const PUBLIC_GUIDE_ASSETS = [
  'guide.css',
  'metarepository.css',
  'course-home.css',
  'index.html',
  'learning-enhancements.css',
  'progress-panel.css',
  'preparation.html',
  'p1-zachem.html',
  'p2-git.html',
  'p3-sdd.html',
  's1-git.html',
  's2-review.html',
  's3-openspec.html',
  's4-product.html',
  's4b-legacy.html',
  's4a-new.html',
  's4-team.html',
  'd1-delivery.html',
  'a1-architecture.html',
  't1-testing.html',
  'r1-release.html',
  'o1-observation.html',
  'intent.html',
  'i1-effect.html',
  'i2-bounds.html',
  'i3-plan.html',
  'i4-accept.html',
] as const;

const SHARED_FILES = [
  'analytics-deck-base.css',
  'analytics-deck-stages.css',
  'analytics-deck-layout.css',
  'analytics-deck-process.css',
  'analytics-deck-responsive.css',
  'analytics-deck-viewport.css',
  'analytics-process-sdd.css',
  'tokens-base.css',
  'buttons.css',
  'site-nav-frame.css',
  'site-nav-phone.css',
  'site-nav-stages.css',
  'site-nav.css',
  'next-step.css',
  'atmosphere.css',
  'atmosphere-contours.svg',
  'course-motion.css',
  'route-strip.css',
  'help-reference.css',
  'glossary.css',
  'corporate-resources.css',
  'harness-levels.css',
  'stage-maturity.css',
  'harness-levels-bpmn.png',
  'fonts/inter-latin.woff2',
  'fonts/inter-cyrillic.woff2',
  'fonts/LICENSE-Inter-OFL.txt',
] as const;

const FAVICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#17231f"/><path d="M19 32h26M32 19v26" stroke="#8ad6bb" stroke-width="6" stroke-linecap="round"/></svg>';

const rewriteHome = (html: string, relativeHome: string): string =>
  html.split(PUBLIC_ROOT).join(relativeHome);
const rewriteLink =
  (marker: string, file: string) =>
  (html: string, relativeHome: string): string =>
    html.replace(
      new RegExp(`(<link\\b[^>]*\\b${marker}\\b[^>]*\\bhref=["'])[^"']+(["'][^>]*>)`, 'iu'),
      `$1${relativeHome}${file}$2`,
    );
const rewriteNavStyles = rewriteLink('data-site-nav-styles', 'site-nav.css');
const rewriteAtmosStyles = rewriteLink('data-atmos-styles', 'atmosphere.css');
const ensureFavicon = (html: string, relativeHome: string): string =>
  /<link\s+rel=["'](?:shortcut )?icon["']/iu.test(html)
    ? html
    : html.replace(
        '</head>',
        `  <link rel="icon" href="${relativeHome}favicon.svg" type="image/svg+xml">\n</head>`,
      );
/** The first paint waits for the script on the pages where it fills the caption of the main button: nothing moves after it. */
const motionScript = (html: string, relativeHome: string): string =>
  `<script defer${/\bdata-continue\b/u.test(html) ? ' blocking="render"' : ''} src="${relativeHome}course-motion.js"></script>`;
/** Quiet motion (course-motion.ts) is added to the course pages that use the shared atmosphere; pages with their own CSP keep their scripts as they are. */
const addMotion = (html: string, relativeHome: string): string =>
  /\bdata-atmos\b/u.test(html) &&
  !/Content-Security-Policy/iu.test(html) &&
  !html.includes('course-motion.js')
    ? html.replace(
        '</head>',
        `  <link rel="stylesheet" href="${relativeHome}route-strip.css">\n  <link rel="stylesheet" href="${relativeHome}course-motion.css">\n  ${motionScript(html, relativeHome)}\n</head>`,
      )
    : html;
// Generated maps pin script hashes; permit only the two shared navigation handlers.
const allowNavigationHandlers = (html: string): string => {
  if (!html.includes('data-global-nav')) return html;
  const hashes = [NAV_ESCAPE_HANDLER, MORE_TOGGLE_HANDLER]
    .map((handler) => `'sha256-${createHash('sha256').update(handler).digest('base64')}'`)
    .join(' ');
  return html.replace(
    /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")([^"]+)(")/iu,
    (_match, start: string, policy: string, end: string) =>
      `${start}${policy.replace(/script-src-attr[^;]*;?/u, '')}; script-src-attr 'unsafe-hashes' ${hashes};${end}`,
  );
};
// Shared control styles travel with every page the builder places.
const addButtonsStyle = (html: string, relativeHome: string): string => {
  const link = `<link rel="stylesheet" href="${relativeHome}buttons.css">`;
  return html.includes(link) ? html : html.replace('</head>', `  ${link}\n</head>`);
};
export const placeHtml = (html: string, relativeHome: string): string =>
  allowNavigationHandlers(
    addButtonsStyle(
      addMotion(
        ensureFavicon(
          rewriteAtmosStyles(
            rewriteNavStyles(
              rewriteHome(
                withStageAside(
                  withPartSwitch(
                    withNavigationRow(resolveCourseNames(html), courseNavigationRow()),
                  ),
                ),
                relativeHome,
              ),
              relativeHome,
            ),
            relativeHome,
          ),
          relativeHome,
        ),
        relativeHome,
      ),
      relativeHome,
    ),
  );

/** One minified ES module with Motion's animate, inView and scroll; the budget is 50 KB. */
const bundlePageScript = (name: string): Promise<string> =>
  bundleBrowserScript(ROOT, resolve(ROOT, SOURCE, name), { minify: true, target: 'es2020' });

export const bundleMotion = (): Promise<string> => bundlePageScript('course-motion.ts');

const missing = (path: string, error: unknown): unknown =>
  error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'
    ? new Error(`Missing course source: ${relative(ROOT, path)}`)
    : error;
const read = async (path: string): Promise<string> =>
  readFile(path, 'utf8').catch((error: unknown) => {
    throw missing(path, error);
  });

/** The stubs of removed pages for a menu row: each leads to the home of that build. */
export const retiredPages = (row: keyof typeof retiredHome): [string, string][] =>
  retiredPageRedirects.map(({ outputPath }) => [
    outputPath,
    redirectStub(retiredHome[row].target, retiredHome[row].label),
  ]);

/** A stub on a previous address: forwards to the current page with the #step anchor kept (meta refresh is the fallback without scripts).
 * `removedLabel` marks the address of a page that left the course (retiredPageRedirects): the link names the home it leads to. */
export const redirectStub = (target: string, removedLabel?: string): string => {
  const title = removedLabel ? 'Section removed' : 'Page moved';
  const body = removedLabel
    ? `This section no longer exists: <a href="${target}">${removedLabel}</a>.`
    : `This page has moved: <a href="${target}">open the new address</a>.`;
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{background:#f4f1e8;color:#1f2a26;font-family:Inter,ui-sans-serif,system-ui,sans-serif}body{margin:0;padding:24px}a{color:#216650}</style><meta http-equiv="refresh" content="0;url=${target}"><link rel="canonical" href="${target}"><title>${title} · AI PDLC Learning</title><script>location.replace("${target}"${target.includes('#') ? '' : ' + location.hash'});</script></head>
<body><p>${body}</p></body>
</html>
`;
};

const addExamplePages = async (write: (path: string, content: string) => void): Promise<void> => {
  for (const name of EXAMPLE_MARKDOWN) {
    const depth = name.split('/').length - 1;
    const markdown = await read(resolve(ROOT, GUIDES, name));
    write(
      'guides/' + examplePagePath(name),
      placeHtml(renderExamplePage(markdown, name, '../'.repeat(depth)), '../'.repeat(depth + 1)),
    );
  }
};

/** Every file of one edition of the course, before the language folders; nothing is written here. */
export const planCoursePages = async (): Promise<SiteEntry[]> => {
  const entries: SiteEntry[] = [];
  const write = (path: string, content: string): void => {
    entries.push({ path, content });
  };
  const copy = async (from: string, path: string): Promise<void> => {
    const file = editionFile(from);
    await access(file).catch((error: unknown) => {
      throw missing(file, error);
    });
    entries.push({ path, from: file });
  };
  const source = (path: string): string => resolve(ROOT, SOURCE, path);

  for (const name of SHARED_FILES) await copy(source(name), name);
  write('course-motion.js', await bundleMotion());
  write('map-progress.js', await bundlePageScript('map-progress.ts'));
  write('glossary-filter.js', await bundlePageScript('glossary-filter.ts'));
  if (courseNavigationRow() === 'public') {
    write('index.html', addSocialPreview(placeHtml(await read(source('index.html')), './')));
    write('landing.css', await readLandingCss());
    write('landing.js', await bundlePageScript('landing.ts'));
    await copy(source('og-cover.png'), 'og-cover.png');
    await copy(source('og-cover-en.png'), 'og-cover-en.png');
  } else {
    write('index.html', redirectStub('guides/index.html'));
  }
  for (const [from, to, home] of [
    ['corporate-resources.html', 'corporate-resources.html', './'],
    ['analytics-process-sdd.html', 'analytics-process-sdd.html', './'],
    ['harness-levels.html', 'harness-levels.html', './'],
    ['roles.html', 'roles.html', './'],
    ['glossary.html', 'glossary.html', './'],
    ['reading.html', 'reading.html', './'],
    ['intent-maturity-map.html', 'intent-maturity-map.html', './'],
    ['examples/credit-calculator.html', 'examples/credit-calculator.html', '../'],
  ] as const) {
    let html = await readPageSource(source(from));
    // The slide-7 override (#37) stays last in the cascade, after the deck's own parts.
    if (from === 'analytics-process-sdd.html')
      html = html.replace(
        '</head>',
        () => '<link rel="stylesheet" href="analytics-process-sdd.css">\n</head>',
      );
    write(to, withReferenceCrumbs(placeHtml(html, home)));
  }
  for (const page of renderStageMaturityPages()) write(page.path, placeHtml(page.content, './'));
  write(
    'examples/credit-calculator.js',
    stripTypeScriptTypes(await read(source('examples/credit-calculator.ts')), { mode: 'strip' }),
  );

  for (const part of LEARNING_ENHANCEMENT_PARTS) {
    const relative = `learning-enhancements/${part}`;
    await copy(resolve(ROOT, GUIDES, relative), `guides/${relative}`);
  }

  for (const name of PUBLIC_GUIDE_ASSETS) {
    const content =
      name === 'learning-enhancements.css'
        ? LEARNING_ENHANCEMENT_PARTS.map(
            (part) => `@import url("./learning-enhancements/${part}");`,
          ).join('\n')
        : name.endsWith('.html')
          ? // Large pages are a shell plus parts, and the course maps of index.html and intent.html are
            // generated parts: the published page gets them put back in.
            await readPageSource(resolve(ROOT, GUIDES, name))
          : await read(resolve(ROOT, GUIDES, name));
    write(
      `guides/${name}`,
      name.endsWith('.html')
        ? placeLessonRoute(placeHtml(fillLessonPage(content), '../'))
        : rewriteHome(content, '../'),
    );
  }
  write(
    `guides/${courseNames.guides.metarepo.file}`,
    placeHtml(await readMetarepositoryGuide(resolve(ROOT, GUIDES)), '../'),
  );
  for (const { outputPath, target } of pageRedirects) write(outputPath, redirectStub(target));
  for (const [outputPath, html] of retiredPages(courseNavigationRow())) write(outputPath, html);
  for (const name of [...PUBLIC_GUIDE_BINARY_ASSETS, ...PUBLIC_GUIDE_DOCUMENT_ASSETS])
    if (name === 'metarepository.md')
      // The download is the concatenation of the split Markdown source, so the served file keeps its text.
      write(`guides/${name}`, await readMetarepositoryMarkdown(resolve(ROOT, GUIDES)));
    else if (name.endsWith('.md'))
      write(`guides/${name}`, siteMarkdownLinks(await read(resolve(ROOT, GUIDES, name))));
    else await copy(resolve(ROOT, GUIDES, name), `guides/${name}`);
  await addExamplePages(write);
  write('guides/guide-data.js', await readGuideScript());
  write('favicon.svg', FAVICON);
  write('favicon.ico', FAVICON);
  return entries;
};
