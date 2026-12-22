import type { ReferenceGlossaryGroup } from '../types.ts';

export const workingEnvironment: ReferenceGlossaryGroup = {
  key: 'working-environment',
  label: 'Work environment and sources',
  description: 'Tools, publishing, gateways, and operational constraints.',
  entries: [
    {
      term: 'SSO',
      definition: 'Single sign-on across multiple systems with one account.',
    },
    {
      term: 'AI harness',
      definition:
        "Harness: an agent's working environment and everything around it, including tools, rules, automated checks, and logs. An enterprise harness brings together models, agents, documents, tools, isolated workspaces, policies, and observability.",
    },
    {
      term: 'Isolated environment',
      definition:
        'A separate environment for one task or session, created from a template with limited permissions and removable when the work is done.',
    },
    {
      term: 'Model gateway',
      definition:
        'A single access point for authorized models. It selects a model based on policy, task, data, quality, cost, and availability.',
    },
    {
      term: 'Source of truth',
      definition:
        'The sole approved source from which new requirements or specifications at a given level originate.',
    },
    {
      term: 'Published view',
      definition:
        'A one-way view of a source for reading or distribution. Edits to the view do not automatically change the source.',
    },
    {
      term: 'Draft',
      definition:
        'A working version in a secondary tool that must be reviewed and transferred to the primary source.',
    },
    {
      term: 'Confluence',
      definition:
        'In the described process, a read-only mirror of the accepted version in Git. Editing and version control happen in GitLab or GitHub.',
    },
    {
      term: 'Git repository for specifications',
      definition:
        'The primary source for specifications at the first level. It stores the working version, change history, and approvals through merge requests.',
    },
    {
      term: 'Word/DOCX',
      definition:
        'A reference and exchange format for exports or attachments. It is not used for maturity assessment or as a source of requirements.',
    },
    {
      term: 'AI gateway',
      definition:
        'An authorized route for cloud model requests with defined access and data-handling rules.',
    },
    {
      term: 'DLP / AI safeguards',
      definition:
        'Controls for data and route behavior. The policy profile and actual enforcement must be verified separately.',
    },
    {
      term: 'De-identification / synthetic data',
      definition:
        'Preparing data for a safe experiment. This alone does not approve a cloud route.',
    },
    {
      term: 'One-way publishing',
      definition:
        'A Git-to-Confluence flow with no promise of automation and no write-back from Confluence to Git.',
    },
    {
      term: 'Blocked',
      definition:
        'A manual Jira status indicating a confirmed reason why a group cannot be considered ready.',
    },
    {
      term: 'Workspace',
      definition:
        "A contributor's local environment of directories, tools, and settings. It may contain the metarepository, Store, and working copies of code repositories.",
    },
    {
      term: 'VDI',
      definition:
        'Virtual desktop infrastructure: you work on a remote computer through a window on your own device.',
    },
  ],
};
