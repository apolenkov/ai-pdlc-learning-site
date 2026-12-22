import type { StageMap } from './types.ts';

export const stage = {
  number: '03',
  title: 'Architecture and design',
  evidence:
    'Decisions, relationship diagrams, selection criteria, and accepted ADRs in the repository.',
  levels: [
    {
      title: 'The decision is explained',
      practice:
        'For a significant technical choice, document the problem, constraints, options considered, and reason for the choice. Record small changes with no architectural impact as such.',
      ai: 'AI helps identify constraints and possible options in a request, but does not add assumptions to the original requirements.',
      check:
        'The analyst checks constraints against the accepted requirements, and the technical author confirms that the selected option is feasible.',
      next: 'Document the decision’s consequences and how to verify them after implementation.',
    },
    {
      title: 'Consequences are verifiable',
      practice:
        'State the criteria, constraints, and trade-offs for each option being compared. Record impacts on data, security, reliability, and maintainability where applicable.',
      ai: 'AI drafts an option comparison using the supplied criteria and identifies assumptions and unanswered questions.',
      check:
        'Responsible specialists confirm the assessments and check that the chosen option meets the constraints. Label unverified assessments clearly.',
      next: 'Link the accepted decision to the requirement, revision, and conditions for reconsidering it.',
    },
    {
      title: 'Decision linked to a change',
      practice:
        'The accepted architecture decision record (ADR) is stored in Git with history and links to the requirements and change. Record the author, reviewers, approval, and conditions for reconsideration.',
      ai: 'AI drafts an ADR from the requirements and identified options and checks its links. People confirm the decision and content.',
      check:
        'The reviewer checks the rationale, consequences, links, and reconsideration criteria. The approved revision matches the revision referenced by the change.',
      next: 'Revisit the ADR when related requirements or original constraints change.',
    },
  ],
} satisfies StageMap;
