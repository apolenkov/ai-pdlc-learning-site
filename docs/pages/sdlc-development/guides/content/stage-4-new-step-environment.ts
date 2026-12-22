import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Environment with the model',
    why: 'OpenSpec creates the change structure, while the context and rules keep the model from inventing the product. The product owner and tech lead approve the prepared drafts before the first request.',
    actions: [
      'In the VS Code integrated terminal, run the command below from the root of your copy. It creates <code>openspec/config.yaml</code> with <code>schema: spec-driven</code> and language context <code>ru</code>, folders <code>openspec/specs/</code> and <code>openspec/changes/archive/</code>.',
      'The flag <code>--scope project</code> saves the skills in the project. In the VS Code Explorer, open the router file <code>.agents/skills/openspec/SKILL.md</code>. Restart VS Code. From then on, address the model in plain text.',
      `Give the model the prompt below. The product owner reviews and approves <code>README.md</code>: what the product is and where to start. The tech lead approves <code>AGENTS.md</code>. The analyst checks the terms in <code>CONTEXT.md</code> and the five parts of the template (<a href="p1-zachem.html#step-04">the “Write the Intent” step of the “Why We Are Changing the Process” preparation</a>: a header with the author, decision owner, status, and source, followed by Problem, Outcome, Boundaries, Success Measures, and Open Questions).`,
      'Review the file diff in Source Control. Save the environment as a commit in your branch; do not write requirements or code at this step.',
    ],
    links: [],
    examples: [
      {
        label: 'Initialization · VS Code terminal',
        content: 'openspec init --tools kilocode --scope project --language ru --no-animation .',
      },
      {
        label: 'Model prompt · environment setup',
        content:
          'Prepare the environment for the new credit calculator in the root of this copy. OpenSpec is already initialized.\n\nCreate a draft README.md: what the product is and how to get started; the product owner will review it.\nCreate CONTEXT.md with the terms credit calculator, loan, input data, monthly payment, and service, following the glossary from Step 5. Describe what the terms mean; do not invent product behavior.\nCreate AGENTS.md with rules for the model, for the tech lead to approve. Every requirement must have a source; unclear points must become questions for the product owner; do not write code or the main specification by hand.\nCreate intents/intent-template.md following the course template: the header contains “Initiator,” “Decision owner,” “Status” (draft; accepted after approval), and “Source”; then five sections with the headings “## Problem,” “## Outcome,” “## Boundaries,” “## Success Measures,” and “## Open Questions.” Under each heading, include one guiding question: who is affected and how it gets in their way; what the person will be able to do; what is included in the work and what stays as it is; what observable sign will show that it worked; which answers are unconfirmed and whom to ask.\n\nDo not write requirements or code. Show the drafts for review by the product owner, analyst, and tech lead.',
        i18nPre: 'prompt',
      },
    ],
    result:
      'The environment has been reviewed by people and saved as a separate commit in the personal branch.',
    trouble:
      'If OpenSpec is not found, set up the CLI following <a href="../corporate-resources.html#tools">the tools guide</a>. If Kilo does not see the skills after the restart, tell the organizer whether the working copy contains the file <code>.agents/skills/openspec/SKILL.md</code>. If the model starts writing requirements or code, stop it and bring it back to the environment prompt.',
    advanced: null,
    nextUse: { href: '#step-04' },
  },
];
