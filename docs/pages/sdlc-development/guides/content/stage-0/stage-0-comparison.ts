/** Confluence with an approval workflow against Markdown, Git, and GitLab: one fold of the first step. */
type Topic = Readonly<{ title: string; confluence: string; git: string }>;

const TOPICS: readonly Topic[] = [
  {
    title: 'AI agent support',
    confluence:
      'An agent can read and edit pages through approved tools or an API, but its access and the correct version must be arranged separately.',
    git: 'An agent uses the accepted requirements version alongside the code. In course steps 1–5, a model drafts and checks requirements. In the <a href="d1-delivery.html">development workshop</a> a model writes code, and a different model checks it against the accepted change. People confirm the result.',
  },
  {
    title: 'Approval and accountability',
    confluence:
      'A Confluence approval workflow can prevent a document from proceeding until required approvals are given, depending on the edition and extensions.',
    git: 'People make the decisions: one product owner approval and comments on the merge request. In the free edition, GitLab CE, approvals are optional and do not block merging. So the tech lead checks by hand, using the request template, that the latest version is approved.',
  },
  {
    title: 'Changes and history',
    confluence:
      'Confluence has page history, version comparison, and comments on selected text. The link to code is a link to a page version.',
    git: 'Git keeps the history. An MR shows a line-by-line diff of the full change before acceptance, with discussion tied to specific lines.',
  },
  {
    title: 'Requirements → code → test',
    confluence:
      'Links to tasks, code, and tests are maintained manually. An approval workflow does not check whether they are complete.',
    git: 'Scenarios have identifiers, and code, tests, and merge requests (MR) refer to them. The links rely on team rules and pinned repository versions.',
  },
  {
    title: 'CI checks',
    confluence: 'Confluence approval does not run tests. Automated checks require integrations.',
    git: 'Configured CI checks structure, links, and tests, with results shown in the MR. Course exercises run checks locally. CI runs in the product repository (see <a href="s4-team.html">step 4</a>).',
  },
  {
    title: 'Trade-offs',
    confluence:
      'Confluence is convenient in a browser. If the current process already provides the needed links and checks, changing formats alone will not improve it.',
    git: 'This approach requires working with files, branches, merge requests (MR), and conflicts. We use it for requirements that are checked alongside development, while Confluence remains useful for overviews.',
  },
];

const SOURCES: readonly (readonly [label: string, href: string])[] = [
  [
    'Confluence page history and version comparison',
    'https://confluence.atlassian.com/doc/page-history-and-page-comparison-views-139379.html',
  ],
  [
    'Confluence comments on selected text',
    'https://confluence.atlassian.com/doc/comment-on-pages-and-blog-posts-139483.html',
  ],
  ['GitLab review', 'https://docs.gitlab.com/user/project/merge_requests/reviews/'],
  [
    'CI checks for merge requests (MR)',
    'https://docs.gitlab.com/ci/pipelines/merge_request_pipelines/',
  ],
  [
    'MR (merge request) approvals and availability by GitLab edition',
    'https://docs.gitlab.com/user/project/merge_requests/approvals/',
  ],
];

const topicHtml = ({ title, confluence, git }: Topic): string =>
  `<h4>${title}</h4><p><strong>Confluence with an approval workflow.</strong> ${confluence}</p><p><strong>Markdown, Git, and GitLab.</strong> ${git}</p>`;

const sourcesHtml = SOURCES.map(([label, href]) => `<li><a href="${href}">${label}</a></li>`).join(
  '',
);

export const comparison = `<details class="beginner-extra" id="why-markdown-git"><summary>Why Markdown and Git instead of a Confluence template and approval workflow</summary><div class="beginner-extra__body"><p>Programs can read requirements in Markdown and OpenSpec. The goal is for AI agents and automation to keep checking code and tests against them, while people check the results and disputed cases.</p>${TOPICS.map(topicHtml).join('')}<p>Tool capabilities:</p><ul>${sourcesHtml}</ul></div></details>`;
