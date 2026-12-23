import { escapeHtml } from '../site/navigation/site-navigation-contract.ts';
import { readingArticles } from './reading-articles.ts';
import { readingShortLists, readingSteps } from './reading-lists.ts';
import { referenceDocument } from './reference-document.ts';
import type { ReadingArticle } from './types.ts';

/** The title stays in English in every edition: its own language keeps it out of the translation. */
const articleLink = ({ title, url }: ReadingArticle): string =>
  `<a href="${escapeHtml(url)}" lang="en" dir="ltr" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`;

const articleDate = ({ published, updated }: ReadingArticle): string =>
  published === undefined
    ? `<span>updated</span> <time datetime="${updated}">${updated}</time>`
    : `<time datetime="${published}">${published}</time>`;

const shortLists = (): string =>
  readingShortLists
    .map(
      ({ title, articles }) =>
        `<div><h3>${escapeHtml(title)}</h3><ul>${articles.map((key) => `<li>${articleLink(readingArticles[key])}</li>`).join('')}</ul></div>`,
    )
    .join('');

const articleRow = (article: ReadingArticle): string =>
  `<div class="reference-glossary-row"><dt>${articleLink(article)}</dt><dd>${escapeHtml(article.benefit)}<br>${articleDate(article)}</dd></div>`;

const stepGroups = (): string =>
  readingSteps
    .map(
      ({ title, lesson, articles }) =>
        `<section class="reference-glossary-group"><header><div><h3><a href="./${escapeHtml(lesson)}">${escapeHtml(title)}</a></h3></div></header><dl>${articles.map((key) => articleRow(readingArticles[key])).join('')}</dl></section>`,
    )
    .join('\n');

const readingDocument = (): string =>
  referenceDocument(
    'What to read',
    'Selected articles by Anthropic for the steps of the AI PDLC Learning course.',
    `<header class="reference-intro">
      <p class="reference-kicker">Reference · reading</p>
      <h1>What to read</h1>
      <p>Articles by Anthropic, picked for the steps of the course. All of them are in English.</p>
    </header>
    <section class="reference-section" aria-labelledby="reading-short-title">
      <div class="reference-section__heading"><h2 id="reading-short-title">Short on time</h2><p>Three articles for your role.</p></div>
      <div class="reference-team-grid">${shortLists()}</div>
    </section>
    <section class="reference-section" aria-labelledby="reading-steps-title">
      <div class="reference-section__heading"><h2 id="reading-steps-title">By course step</h2><p>The name of a step opens its lesson.</p></div>
      <div class="reference-glossary-list">
        <!-- page-part: steps.html -->
      </div>
    </section>`,
  );

/** The files of the reading page: the shell and its part. */
export const readingPages = (): [name: string, content: string][] => [
  ['reading.html', readingDocument()],
  ['reading/steps.html', stepGroups() + '\n'],
];
