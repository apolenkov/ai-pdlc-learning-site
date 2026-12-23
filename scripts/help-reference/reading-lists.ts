import type { readingArticles } from './reading-articles.ts';

type ArticleKey = keyof typeof readingArticles;
type ReadingList = Readonly<{ title: string; articles: readonly ArticleKey[] }>;

/** Three articles per role for a reader who has little time. */
export const readingShortLists: readonly ReadingList[] = [
  { title: 'For analysts', articles: ['bestPractices', 'opus56', 'judgmentCalls'] },
  { title: 'For developers', articles: ['verification', 'codeReview', 'staleRules'] },
  { title: 'For managers', articles: ['pathToSdlc', 'scalingAgents', 'securingAgents'] },
];

/** The picked articles in the order of the course; the title of a group opens its lesson. */
export const readingSteps: readonly (ReadingList & Readonly<{ lesson: string }>)[] = [
  {
    title: 'Intent and plan',
    lesson: 'guides/intent.html',
    articles: ['ideasIntoAgents'],
  },
  {
    title: 'Why change the process',
    lesson: 'guides/p1-zachem.html',
    articles: ['workingWithAi', 'pathToSdlc'],
  },
  {
    title: 'Product metarepository',
    lesson: 'guides/p4-metarepository.html',
    articles: ['agentMemory'],
  },
  {
    title: 'Review and agree on requirements',
    lesson: 'guides/s2-review.html',
    articles: ['judgmentCalls'],
  },
  {
    title: 'Product team',
    lesson: 'guides/s4-team.html',
    articles: ['artifacts', 'html'],
  },
  {
    title: 'Product context',
    lesson: 'guides/s4-product.html',
    articles: ['bestPractices', 'opus56', 'rethinking', 'contextRules'],
  },
  {
    title: 'Architecture and design',
    lesson: 'guides/a1-architecture.html',
    articles: ['infrastructure'],
  },
  {
    title: 'Development workshop',
    lesson: 'guides/d1-delivery.html',
    articles: ['staleRules', 'codeReview', 'prsDoubled', 'unintendedActions', 'skills', 'effort'],
  },
  {
    title: 'Testing and evidence',
    lesson: 'guides/t1-testing.html',
    articles: ['verification', 'rustMigration', 'evals', 'sixTeams'],
  },
  {
    title: 'Release decision',
    lesson: 'guides/r1-release.html',
    articles: ['afterPr', 'chaosLoop'],
  },
  {
    title: 'Observing the outcome',
    lesson: 'guides/o1-observation.html',
    articles: ['scheduledSummaries', 'alwaysOn'],
  },
  {
    title: 'Harness levels and Dark Factory',
    lesson: 'harness-levels.html',
    articles: [
      'scalingAgents',
      'harnessDesign',
      'governance',
      'block',
      'containment',
      'securingAgents',
      'dynamicWorkflows',
    ],
  },
];
