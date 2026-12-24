import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { Marked } from 'marked';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { readingTime } from '../../docs/pages/sdlc-development/guides/renderer/text/reading-time.ts';
import { buildRoute, routeLabel } from '../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  nextTargets,
  previousStep,
  targetLabel,
} from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { withoutTags } from '../lib/html-text.ts';
import { mapTargets } from '../lib/markdown-links.ts';
import { placeOfPage } from '../site/navigation/course-map/course-stages.ts';
import { escapeHtml, renderSiteNavigation } from '../site/navigation/site-navigation-contract.ts';

const route = buildRoute(courseNames, {});
const current = route.find((step) => step.id === 'metarepo');
if (!current) throw new Error('The metarepository step is missing from the route');
const guide = courseNames.guides.metarepo;
const title = routeLabel({ ...current, title: guide.title });
const previous = previousStep(route, 'metarepo');
const next = nextTargets(route, 'metarepo')[0];
if (!previous || !next) throw new Error('The metarepository step has no neighbours on the route');
const routeNavigation = `<nav class="meta-route" aria-label="Place in the learning path"><a class="btn btn--link" rel="prev" href="${previous.href}">← ${escapeHtml(routeLabel(previous, true))}</a><a class="btn btn--link" href="preparation.html">To the preparation</a><a class="btn btn--secondary" rel="next" href="${next.href}">${escapeHtml(targetLabel(next))} →</a></nav>`;
const icon = (path: string): string =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
// The document tools sit beside the route at the end of the guide.
const pageTools = `<nav class="meta-tools" aria-label="Page actions"><a class="btn btn--secondary btn--s meta-tool" href="metarepository.md" download aria-label="Download Markdown" title="Download Markdown">${icon('<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16"/>')}</a><button class="btn btn--secondary btn--s meta-tool" type="button" onclick="window.print()" aria-label="Print / PDF" title="Print / PDF">${icon('<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>')}</button></nav>`;
const tableScrollLabels = { table: 'Table', scroll: 'horizontal scrolling' };

const CLOSE_ICON = icon('<path d="m6 6 12 12M18 6 6 18"/>');
/** The same margin contents as on the other lessons (renderer/page/steps.ts), over the H2 sections. */
const renderContents = (headings: readonly { id: string; html: string }[]): string =>
  `<nav class="step-toc" id="step-toc" popover aria-labelledby="step-toc-title"><h2 id="step-toc-title">Contents</h2><button class="step-toc__close" type="button" popovertarget="step-toc" popovertargetaction="hide" aria-label="Close">${CLOSE_ICON}</button><ol>${headings.map(({ id, html }) => `<li><a href="#${escapeHtml(id)}">${html}</a></li>`).join('')}</ol></nav>`;

/** The Markdown paragraph that the page shows as the lesson goal, above the rest of the introduction. */
const GOAL = /<p><strong>(?:What you will learn|Что вы получите)\.<\/strong>\s*([\s\S]*?)<\/p>/u;

const printScript = `<script>
    const openedForPrint = new Set();
    window.addEventListener('beforeprint', () => {
      document.querySelectorAll('details:not([open])').forEach((item) => { openedForPrint.add(item); item.open = true; });
    });
    window.addEventListener('afterprint', () => {
      openedForPrint.forEach((item) => { item.open = false; }); openedForPrint.clear();
    });
  </script>`;

const addCopyButtons = (content: string): string =>
  content.replace(/<pre>([\s\S]*?)<\/pre>/gu, (_pre, code: string) => {
    const marker = code.startsWith('<code class="language-markdown"># EXP-001:')
      ? ' data-i18n-pre="template"'
      : '';
    return `<div class="terminal-copy"><div class="example-toolbar"><button type="button" class="btn btn--link btn--s copy-example">Copy</button></div><pre tabindex="0"${marker}>${code}</pre><span class="copy-status" role="status" aria-live="polite"></span></div>`;
  });

/** The anchor of the title from the time the guide was written in Russian: links to it stay valid. */
const TITLE_ID = 'мета-репозиторий-продукта';

/** The tracked Markdown is the only content source; raw HTML diagrams are intentional. */
/** A phone with large text breaks the long word with a hyphen; its own element keeps the sign apart from the word. */
const breakable = (title: string): string =>
  title.replace('Метарепозиторий', 'Мета<span>\u00AD</span>репозиторий');

export const renderMetarepositoryGuide = (markdown: string): string => {
  const headings: { id: string; html: string }[] = [];
  const slugs = new Map<string, number>();
  let titleCount = 0;
  const parser = new Marked({
    gfm: true,
    renderer: {
      table({ header, rows }) {
        const headings = header.map((cell) => this.parser.parseInline(cell.tokens));
        const labels = header.map((cell) => withoutTags(cell.text).replace(/[*_`]/gu, ''));
        const table = `<table class="meta-table"><thead><tr>${headings.map((heading) => `<th scope="col">${heading}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell, index) => `<td data-label="${escapeHtml(labels[index] ?? '')}">${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        const scrollLabel = `${tableScrollLabels.table}: ${tableScrollLabels.scroll}`;
        return `<div class="meta-table-wrap"><p class="meta-table-hint" aria-hidden="true"></p><div class="meta-table-scroll" role="region" aria-label="${escapeHtml(scrollLabel)}" tabindex="0">${table}</div></div>\n`;
      },
      link({ href }) {
        const target = Object.values(courseNames.guides).find((item) => item.file === href);
        // Short menu names («Markdown, Git, GitLab») read better inside sentences than full titles.
        if (target)
          return `<a href="${escapeHtml(href)}">${escapeHtml((target as { short?: string }).short ?? target.title)}</a>`;
        return false;
      },
      heading({ depth, text, tokens }) {
        const explicitId = /\s+\{#([a-z][a-z0-9-]*)\}\s*$/iu.exec(text)?.[1];
        const label = text.replace(/\s+\{#[a-z][a-z0-9-]*\}\s*$/iu, '');
        const base =
          (depth === 1 ? TITLE_ID : explicitId) ??
          (withoutTags(label.normalize('NFKC').toLowerCase())
            .replace(/[^\p{L}\p{N}]+/gu, '-')
            .replace(/^-|-$/gu, '') ||
            'section');
        const occurrence = (slugs.get(base) ?? 0) + 1;
        slugs.set(base, occurrence);
        const id = occurrence === 1 ? base : `${base}-${occurrence}`;
        const html = this.parser.parseInline(tokens).replace(/\s+\{#[a-z][a-z0-9-]*\}\s*$/iu, '');
        if (depth === 1) titleCount += 1;
        if (depth === 2) headings.push({ id, html });
        const number = depth === 2 && /^\p{L}+\s+(\d+)\./u.exec(label)?.[1];
        const heading = number ? `<span id="step-${number.padStart(2, '0')}">${html}</span>` : html;
        return `<h${depth} id="${escapeHtml(id)}">${depth === 1 ? breakable(escapeHtml(title)) : heading}</h${depth}>\n`;
      },
    },
  });
  const content = parser.parse(markdown, { async: false });
  if (titleCount !== 1 || (content.match(/<h1\b/gu) ?? []).length !== 1) {
    throw new Error('Metarepository guide must contain exactly one Markdown H1');
  }
  if (headings.length === 0)
    throw new Error('Metarepository guide requires H2 sections for its contents');
  const accessibleContent = addCopyButtons(content);
  const h1 = /<h1\b[^>]*>[\s\S]*?<\/h1>/u.exec(accessibleContent)?.[0];
  if (!h1) throw new Error('Metarepository guide must render an H1');
  const firstSection = accessibleContent.indexOf('<h2');
  const intro = accessibleContent.slice(0, firstSection).replace(h1, '');
  const summary = /<p>[\s\S]*?<\/p>/u.exec(intro)?.[0] ?? '';
  const goal = GOAL.exec(intro)?.[1];
  if (!goal) throw new Error('Metarepository guide must say what the reader will learn');
  const start = headings.find(({ id }) => id === 'find-product');
  if (!start) throw new Error('Metarepository guide must keep the find-product section');
  const navigation = renderSiteNavigation({
    place: placeOfPage(`guides/${guide.file}`),
  });
  return `<!doctype html>
<!-- Generated from metarepository.md by scripts/guides/build-metarepository-guide.ts. -->
<html lang="en" data-atmos data-section="analysis">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#f4f1e8">
  <meta name="description" content="${escapeHtml(guide.gain)}.">
  <title>${escapeHtml(title)} · AI PDLC Learning</title>
  <link rel="stylesheet" data-site-nav-styles href="../site-nav.css">
  <link rel="stylesheet" data-atmos-styles href="../atmosphere.css">
  <link rel="stylesheet" href="guide.css">
  <link rel="stylesheet" href="learning-enhancements.css">
  <link rel="stylesheet" href="metarepository.css">
</head>
<body data-stage="metarepo">
  <a class="skip-link" href="#guide-content">Skip to main content</a>
  ${navigation}
  <div class="shell">
  <header class="hero"><div>${h1}<div class="hero-actions"><a class="btn btn--primary hero-start" href="#${escapeHtml(start.id)}">Start ↓</a></div>${summary.replace('<p>', '<p class="hero-summary">')}</div><aside class="proof" aria-labelledby="proof-title"><span id="proof-title">Observable result</span><strong>${escapeHtml(guide.gain)}</strong></aside></header>
  <main class="grid" id="guide-content" tabindex="-1">
    <div class="lesson-top">
      <section class="lesson-goal" aria-labelledby="lesson-goal-title"><h2 id="lesson-goal-title">What you will learn</h2><p>${goal}</p>${readingTime(accessibleContent.slice(firstSection))}</section>
      <div class="meta-content">
${intro.replace(summary, '').replace(GOAL, '')}
      </div>
    </div>
    ${renderContents(headings)}
    <div class="lesson-main">
    <article id="metarepository-guide" class="meta-content">
${accessibleContent.slice(firstSection)}
    </article>
    <footer class="meta-footer">${routeNavigation}${pageTools}</footer>
    </div>
  </main>
  </div>
  <script defer src="guide-data.js"></script>
${printScript}
</body>
</html>
`;
};

/**
 * The parts live in `metarepository/`, one level below the page and the download that the build
 * makes of them in `guides/`; in the sources they reach the neighbouring guides through `../`,
 * and at build time the target gets back the plain name of the file next to the page.
 */
export const pageGuideLinks = (markdown: string): string =>
  mapTargets(markdown, (target) => target.replace(/^\.\.\//u, ''));

/**
 * The tracked Markdown is split into `metarepository.md` and the ordered parts in
 * `metarepository/`; concatenated they are the single source of the guide text.
 */
export const readMetarepositoryMarkdown = async (guideDirectory: string): Promise<string> => {
  const main = await readFile(resolve(guideDirectory, 'metarepository.md'), 'utf8');
  const partsDirectory = resolve(guideDirectory, 'metarepository');
  const parts = (await readdir(partsDirectory)).filter((name) => /^[^.]+\.md$/u.test(name)).sort();
  const contents = await Promise.all(
    parts.map((name) => readFile(resolve(partsDirectory, name), 'utf8')),
  );
  return pageGuideLinks(main + contents.join(''));
};

/** Render the guide page from the tracked Markdown source; the page is build output, never a source file. */
export const readMetarepositoryGuide = async (guideDirectory: string): Promise<string> =>
  renderMetarepositoryGuide(await readMetarepositoryMarkdown(guideDirectory));
