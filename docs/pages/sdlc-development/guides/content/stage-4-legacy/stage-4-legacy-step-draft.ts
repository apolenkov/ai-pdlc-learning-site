import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Have the model draft baseline-current-state',
    why: 'The model compiles verifiable requirements from the sources. It lists the discrepancies, but the decision stays with you: otherwise the draft will quietly mix the current product with the desired improvements.',
    actions: [
      'Open Kilo in your copy of the base. Give the model the texts of the two documents and the observations; send the prompt from the block below.',
      'Check that the only files created are <code>openspec/changes/baseline-current-state/</code>: <code>proposal.md</code>, <code>tasks.md</code> and <code>specs/&lt;component&gt;/spec.md</code>. The requirements delta (the spec.md files) must include the sections <code>## ADDED Requirements</code> and scenarios <code>#### Scenario:</code> with <code>WHEN</code> and <code>THEN</code>.',
      'Make sure the discrepancies and source references are recorded in <code>proposal.md</code>; the model did not make decisions for you or add future enhancements to the current state.',
    ],
    example: {
      label: 'Current state draft · model prompt',
      i18nPre: 'prompt',
      content:
        "Read AGENTS.md and README.md in the provided repository. Use only the supplied texts of the 2021 specification and the Confluence page in docs/legacy/, along with the analyst's observations in observed-2026.md.\nCreate the first change in openspec/changes/baseline-current-state/ with proposal.md, tasks.md, and ADDED requirements for the payment-calculation, input-validation, and calculator-screen components. Do not change openspec/specs/, source documents, or code.\nDescribe only the current state, including known defects. Cite a source for every requirement and scenario. Format scenarios as #### Scenario: and - **WHEN** / - **THEN**. Do not invent checks that are absent from the sources.\nIn proposal.md, list every discrepancy you find in a table with columns Specification / Confluence / observations / decision (leave blank for now), followed by open questions. Do not resolve discrepancies yourself; list the options and ask a person to decide.\nIn tasks.md, plan a check of each scenario against the analyst's observations and leave the tasks open. Do not implement anything. Do not add constraints, fix defects, or approve anything on behalf of people.",
    },
    links: [],
    result:
      'The change folder contains draft requirements, a discrepancy table, and an open reconciliation plan. The main spec is still empty.',
    trouble:
      'If the model resolved discrepancies right away or fixed a known defect, steer it back to the sources. This task is to record the current state and questions; fixing the previous result belongs to Intent 1, the minimum amount to Intent 2.',
    advanced: null,
    nextUse: { href: '#step-05' },
  },
];
