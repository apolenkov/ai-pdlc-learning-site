import type { ReadingArticle } from '../types.ts';

/* Publications by Anthropic. Titles and dates are those of the page itself, checked on 2026-12-23. */
export const readingArticles = {
  workingWithAi: {
    title: 'Working with AI',
    url: 'https://www.anthropic.com/research/working-with-ai',
    published: '2026-11-23',
    benefit: '66 interviews at 58 companies: the gains come from changing how work is organized.',
  },
  pathToSdlc: {
    title: 'The path to an AI-native SDLC: where and how to start',
    url: 'https://claude.com/resources/articles/the-path-to-an-ai-native-sdlc-where-and-how-to-start',
    published: '2026-12-17',
    benefit: 'Where to start: find where work waits the longest and fix that one place first.',
  },
  ideasIntoAgents: {
    title: "How Anthropic's engineers turn ideas into AI agents",
    url: 'https://claude.com/resources/articles/how-anthropics-engineers-turn-ideas-into-ai-agents',
    published: '2026-12-07',
    benefit:
      'How to tell whether a task needs an agent, what counts as done, and how to launch it.',
  },
  agentMemory: {
    title: 'The components of agent memory',
    url: 'https://www.anthropic.com/research/components-of-agent-memory',
    published: '2026-11-06',
    benefit: 'How an agent chooses what to remember and later corrects mistakes in its notes.',
  },
  judgmentCalls: {
    title: 'How AI agents shape experts’ judgment calls',
    url: 'https://www.anthropic.com/research/agents-judgment-calls',
    published: '2026-10-27',
    benefit:
      'Analysts in a trial mostly took the option the agent favored. Learn to judge for yourself.',
  },
  artifacts: {
    title: 'How the Claude Code team uses Artifacts',
    url: 'https://claude.com/resources/articles/how-the-claude-code-team-uses-artifacts',
    published: '2026-12-16',
    benefit: 'Which documents are temporary and which need an owner.',
  },
  html: {
    title: 'Using Claude Code: The unreasonable effectiveness of HTML',
    url: 'https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html/',
    published: '2026-05-20',
    benefit: 'Why a plan or a report is easier to read as a web page than as Markdown text.',
  },
  bestPractices: {
    title: 'Best practices for Claude Code',
    url: 'https://code.claude.com/docs/en/best-practices',
    updated: '2026-12-21',
    benefit: 'How to ask, give the agent a check to run, and write the rules file.',
  },
  opus56: {
    title: 'Getting the most out of Opus 5.6',
    url: 'https://claude.dev/blog/getting-the-most-out-of-opus-5-6/',
    published: '2026-12-21',
    benefit: 'How to hand over a big task and limit how much the model checks its own work.',
  },
  rethinking: {
    title: 'Rethinking Claude Code best practices',
    url: 'https://claude.dev/blog/rethinking-claude-code-best-practices/',
    published: '2026-12-16',
    benefit:
      'What can replace approving every step: permissions, a sandbox, and checks that must pass.',
  },
  contextRules: {
    title: 'The new rules of context engineering for Claude 5 generation models',
    url: 'https://claude.dev/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models/',
    published: '2026-07-24',
    benefit: 'What to remove from rules files and how to load the rest only when needed.',
  },
  infrastructure: {
    title: "Don't let infrastructure slow down your agent build",
    url: 'https://claude.com/resources/articles/dont-let-infrastructure-slow-down-your-agent-build',
    published: '2026-12-14',
    benefit:
      'Access and data delay an agent more often than the agent itself: what to request early.',
  },
  staleRules: {
    title: 'Unhobbling agent harnesses',
    url: 'https://claude.dev/blog/unhobbling-agent-harnesses/',
    published: '2026-12-08',
    benefit: 'Which old instructions now get in the way of newer models.',
  },
  codeReview: {
    title: 'How the Claude Code team does code review',
    url: 'https://claude.dev/blog/solving-code-review-at-anthropic/',
    published: '2026-10-15',
    benefit:
      'Review that matches the risk: the agent checks first, then a person where it matters.',
  },
  prsDoubled: {
    title: "Our PRs doubled every 45 days. Here's how code review kept up.",
    url: 'https://claude.dev/blog/our-prs-doubled-every-45-days/',
    published: '2026-12-08',
    benefit: 'How to decide which changes a person still has to review.',
  },
  unintendedActions: {
    title: 'Investigating unintended model actions in our evaluations and internal use',
    url: 'https://www.anthropic.com/research/investigating-unintended-model-actions',
    published: '2026-10-09',
    benefit: 'Why an agent works around a restriction. Useful when you write its limits.',
  },
  skills: {
    title: 'Lessons from building Claude Code: How we use skills',
    url: 'https://claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills/',
    published: '2026-06-03',
    benefit: 'Which skills, or reusable instructions, help and how to write them.',
  },
  effort: {
    title: 'Using Claude Code: Spending your effort',
    url: 'https://claude.dev/blog/spending-your-effort/',
    published: '2026-09-25',
    benefit: 'When a higher effort setting of the model helps and when it is wasted.',
  },
  verification: {
    title: 'How the Claude Code team thinks about verification',
    url: 'https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/',
    published: '2026-11-16',
    benefit: 'Which checks you can trust when an agent runs them.',
  },
  rustMigration: {
    title: 'Migrating our Messages API to Rust',
    url: 'https://www.anthropic.com/research/migrating-api-to-rust',
    published: '2026-11-25',
    benefit: 'How to check a rewritten system against the old one, beyond what the tests cover.',
  },
  evals: {
    title: 'Demystifying evals for AI agents',
    url: 'https://www.anthropic.com/research/demystifying-evals-for-ai-agents',
    published: '2026-01-09',
    benefit: 'How to build test tasks that show whether an agent works.',
  },
  sixTeams: {
    title: 'How to evaluate new models: four best practices from six teams',
    url: 'https://claude.com/resources/articles/how-teams-evaluate-new-models',
    published: '2026-12-17',
    benefit: 'How teams compare models on their own tasks before switching.',
  },
  afterPr: {
    title: 'A practical guide to shipping with Claude Code',
    url: 'https://claude.dev/blog/the-work-after-you-open-a-pr/',
    published: '2026-11-24',
    benefit: 'What happens between opening a PR and merging it, and what to hand to the agent.',
  },
  chaosLoop: {
    title:
      'Using a "chaos loop" to harden the Claude Docs launch: 60 server errors across billions of requests',
    url: 'https://claude.dev/blog/chaos-loop-claude-docs-launch/',
    published: '2026-11-17',
    benefit: 'Break a test copy on purpose before release to find failures early.',
  },
  scheduledSummaries: {
    title: 'Building effective agent automations',
    url: 'https://claude.dev/blog/building-effective-agent-automations/',
    published: '2026-10-08',
    benefit: 'Scheduled summaries you can trust, and the ways they fail unnoticed.',
  },
  alwaysOn: {
    title: 'Building always-on agents: agentic AI architecture',
    url: 'https://claude.com/resources/articles/building-always-on-agents',
    published: '2026-11-13',
    benefit: 'What an agent that runs all the time is made of and how its results reach people.',
  },
  scalingAgents: {
    title: 'Evidence from scaling agents at Anthropic',
    url: 'https://www.anthropic.com/institute/scaling-agents',
    published: '2026-12-15',
    benefit: 'When more agents help, and when they mostly produce reports and requests.',
  },
  harnessDesign: {
    title: 'Harness design for long-running application development',
    url: 'https://www.anthropic.com/research/harness-design-long-running-apps',
    published: '2026-03-24',
    benefit: 'Why long work needs a separate reviewer: agents tend to praise their own results.',
  },
  governance: {
    title: 'The political economy of multi-agent governance',
    url: 'https://www.anthropic.com/research/multi-agent-governance',
    published: '2026-12-09',
    benefit: 'How a group of agents fails together: too many rules and poor coordination.',
  },
  block: {
    title: 'How Block orchestrates Claude Fable across thousands of pull requests',
    url: 'https://claude.com/resources/articles/how-block-orchestrates-claude-fable-across-thousands-of-pull-requests',
    published: '2026-10-08',
    benefit:
      'One company’s experience: agents do large migrations, people approve merges and releases.',
  },
  containment: {
    title: 'How we contain Claude across products',
    url: 'https://www.anthropic.com/research/how-we-contain-claude',
    published: '2026-05-25',
    benefit: 'Limit what the agent can reach first, then write instructions.',
  },
  securingAgents: {
    title: 'The enterprise guide to securing coding agents',
    url: 'https://claude.com/resources/articles/enterprise-guide-to-securing-coding-agents',
    published: '2026-11-23',
    benefit: 'The risks of coding agents and several layers of protection against them.',
  },
  dynamicWorkflows: {
    title: 'A harness for every task: dynamic workflows in Claude Code',
    url: 'https://claude.dev/blog/a-harness-for-every-task-dynamic-workflows-in-claude-code/',
    published: '2026-06-02',
    benefit: 'How Claude builds a group of agents for a task, and when not to.',
  },
} as const satisfies Readonly<Record<string, ReadingArticle>>;
