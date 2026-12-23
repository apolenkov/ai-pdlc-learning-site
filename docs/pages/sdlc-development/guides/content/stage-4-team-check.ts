import type { LearnerCheck } from '../../../../../scripts/learner-guide-types.ts';

export const check: LearnerCheck[] = [
  {
    id: 'why-metarepository',
    text: 'I can explain why a product meta-repository is needed.',
    answer: {
      expected:
        'Your explanation names the trouble and the change: requirements retold from documents and emails lose versions, while in the meta-repository each requirement is one file with history and an approval of a specific version.',
      reason: 'Without this reason, collecting the product context looks like extra paperwork.',
      otherwise:
        'Open the “Problem → goal” diagram and say the difference between its two halves in one sentence.',
      section: 'step-01',
    },
  },
  {
    id: 'six-roles-review',
    text: 'I can name six roles and the part each one plays in review.',
    answer: {
      expected:
        'The product owner approves the requirements, the analyst comments on meaning and completeness, the tech lead on feasibility. The architect joins on triggers or in a dispute, the developer reviews code in the workshop, the model gives no approval.',
      reason:
        'Approving the requirements and accepting the code are separate decisions of different people.',
      otherwise: 'Open the “Roles at a glance” table and read its “In review” column role by role.',
      section: 'step-02',
    },
  },
  {
    id: 'repository-layouts',
    text: 'I can tell the single-repository layout apart from the “meta-repo and services” layout.',
    answer: {
      expected:
        'One service: code and requirements live in one repository. Product: product-meta keeps context and links, product-specs keeps requirements and changes, and each service keeps its code and a pointer to the requirements: <code>store: product-specs</code>',
      reason:
        'Several services share the requirements, so they cannot sit next to the code of one of them.',
      otherwise:
        'For a requirements change, its task statuses, the archive and the code, name the repository each goes to. In the product layout only the code goes to a service.',
      section: 'step-03',
    },
  },
  {
    id: 'gitlab-checks-agreement',
    text: 'I know what GitLab CE checks by itself and what relies on agreement and the MR template.',
    answer: {
      expected:
        'GitLab CE 15.10 holds the protected main branch, merge by Maintainer only, a successful pipeline and resolved discussions. The approval, the two comments, no approving your own request and a new approval after new commits rest on the agreement and the MR template.',
      reason: 'A rule the platform does not enforce holds only while people follow it.',
      otherwise:
        'Compare the two columns of the diagram again. If your GitLab differs, ask the tech lead and count the rule as manual until the platform is shown to enforce it.',
      section: 'step-04',
    },
  },
];
