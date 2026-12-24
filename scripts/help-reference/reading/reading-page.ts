import { escapeHtml } from '../../site/navigation/site-navigation-contract.ts';
import { referenceDocument } from '../reference-document.ts';
import type { ReadingArticle } from '../types.ts';
import { readingArticles } from './reading-articles.ts';
import { readingShortLists, readingSteps } from './reading-lists.ts';

/** The title stays in English in every edition: its own language keeps it out of the translation. */
const articleLink = ({ title, url }: ReadingArticle): string =>
  `<a href="${escapeHtml(url)}" lang="en" dir="ltr" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`;

const articleDate = ({ published, updated }: ReadingArticle): string =>
  published === undefined
    ? `<span>updated</span> <time datetime="${updated}">${updated}</time>`
    : `<time datetime="${published}">${published}</time>`;

const lessonLink = ({ lesson, title }: Readonly<{ lesson: string; title: string }>): string =>
  `<a href="./${escapeHtml(lesson)}">${escapeHtml(title)}</a>`;

type Pick = (typeof readingShortLists)[number]['picks'][number];

const pickRow = ({ article, action, at }: Pick): string => {
  const place = at ?? readingSteps.find(({ articles }) => articles.includes(article));
  if (!place) throw new Error(`Reading page: no course step has the article "${article}"`);
  return `<li>${articleLink(readingArticles[article])}<p><strong>After reading:</strong> <span>${escapeHtml(action)}</span><br><span>Where to do it:</span> ${lessonLink(place)}</p></li>`;
};

const shortLists = (): string =>
  readingShortLists
    .map(
      ({ title, picks }) =>
        `<div><h3>${escapeHtml(title)}</h3><ul class="reading-picks">${picks.map(pickRow).join('')}</ul></div>`,
    )
    .join('');

const articleRow = (article: ReadingArticle): string =>
  `<div class="reference-glossary-row"><dt>${articleLink(article)}</dt><dd>${escapeHtml(article.benefit)}<br>${articleDate(article)}</dd></div>`;

/** The articles of a step are folded so that the steps fit a phone; the title stays a link. */
const stepGroups = (): string =>
  readingSteps
    .map(
      (step) =>
        `<section class="reference-glossary-group"><header><div><h3>${lessonLink(step)}</h3></div></header><details class="reading-step"><summary><span>Articles</span> · ${step.articles.length}</summary><dl>${step.articles.map((key) => articleRow(readingArticles[key])).join('')}</dl></details></section>`,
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
      <div class="reference-section__heading"><h2 id="reading-short-title">Short on time</h2><p>Pick one article for your role, read it, then do the task under it.</p></div>
      <div class="reference-team-grid">${shortLists()}</div>
    </section>
    <section class="reference-section" aria-labelledby="reading-steps-title">
      <div class="reference-section__heading"><h2 id="reading-steps-title">By course step</h2><p>The name of a step opens its lesson.</p></div>
      <div class="reference-glossary-list reading-steps">
        <!-- page-part: steps.html -->
      </div>
    </section>`,
  );

/** The files of the reading page: the shell and its part. */
export const readingPages = (): [name: string, content: string][] => [
  ['reading.html', readingDocument()],
  ['reading/steps.html', stepGroups() + '\n'],
];
