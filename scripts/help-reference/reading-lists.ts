import type { readingArticles } from './reading-articles.ts';

type ArticleKey = keyof typeof readingArticles;
type Lesson = Readonly<{ title: string; lesson: string }>;
type ShortList = Readonly<{
  title: string;
  /**
   * `action` is one thing from the article, done in the lesson of its course step;
   * `at` names another lesson where the step has no place to do it.
   */
  picks: readonly Readonly<{ article: ArticleKey; action: string; at?: Lesson }>[];
}>;

type ReadingStep = Lesson & Readonly<{ articles: readonly ArticleKey[] }>;

/** Three articles per role for a reader who has little time. */
export const readingShortLists: readonly ShortList[] = [
  {
    title: 'For analysts',
    picks: [
      {
        article: 'bestPractices',
        action:
          'Write down one decision or term the model cannot find in the files, and add it to your prompt.',
      },
      {
        article: 'opus56',
        action:
          'Add two lines to the model review prompt: how you will judge the answer, and how much checking you want.',
      },
      {
        article: 'judgmentCalls',
        action:
          'Write your own decision on the draft first, then ask the model for the strongest case against it.',
      },
    ],
  },
  {
    title: 'For developers',
    picks: [
      {
        article: 'verification',
        action:
          'Write in verification.md one rule that holds for any input, for example: after an input error no result is shown.',
      },
      {
        article: 'codeReview',
        action:
          'Add three lines to your Merge Request description: how it was tested, the risk, and how to revert.',
      },
      {
        article: 'staleRules',
        action:
          'Take one rule in AGENTS.md and write when it applies and why. If you find no reason, propose removing it.',
        at: {
          title: 'Starting requirements for a new product',
          lesson: 'guides/s4a-new.html#step-03',
        },
      },
    ],
  },
  {
    title: 'For managers',
    picks: [
      {
        article: 'pathToSdlc',
        action:
          'For one finished request, write how many days it waited at each stage, and mark the longest wait.',
      },
      {
        article: 'scalingAgents',
        action:
          'Before adding a second agent, split one current task into parts that do not depend on each other.',
        at: { title: 'Change plan', lesson: 'guides/i3-plan.html' },
      },
      {
        article: 'securingAgents',
        action:
          'List what your agent can do that cannot be undone and write who approves each action, following the permissions matrix in the lesson.',
        at: { title: 'Product team', lesson: 'guides/s4-team.html#step-04' },
      },
    ],
  },
];

/** The picked articles in the order of the course; the title of a group opens its lesson. */
export const readingSteps: readonly ReadingStep[] = [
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
