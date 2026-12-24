import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Intent 0 and the first change',
    why: 'There are no observations of a working product here. Every requirement is based on a request or answer from the product owner. The model clarifies ambiguities and records the decision in proposal.md.',
    actions: [
      'The product owner creates <code>intents/intent-0-monthly-payment.md</code> using the block below. The analyst helps clarify the meaning of the five answers and keeps them in this file.',
      'Give the model the second block: create <code>openspec/changes/add-monthly-payment/</code>. One capability — <code>credit-calculator</code>, as in step 5 “Product context”; the team decides how to split it into components.',
      "<strong>Product owner's answers to the model's questions (for the exercise):</strong> initial values 3,000,000 ₽, 16%, 240 months; the payment is in whole rubles. 120,000 ₽ / 0% / 12 months → 10,000 ₽; 10,001 ₽ / 0% / 2 months → 5,001 ₽. There are no amount or term limits yet; nothing is stored. These are the product owner's answers, not observations: the product does not exist yet. Record the answers in <code>proposal.md</code>.",
      "If the product owner has not decided yet, leave an open question in <code>proposal.md</code>; the model does not decide on its own. In the first change <code>specs/credit-calculator/spec.md</code> contains only ADDED requirements. In <code>tasks.md</code> implementation tasks are open. <code>design.md</code> is not needed: there is no integration with an external system and no other triggers or dispute, so no architect is required. In course step 5, there is such a trigger — the bank's system.",
    ],
    links: [],
    examples: [
      {
        label: "Product owner's intent · intent-0-monthly-payment.md",
        content:
          '# Intent 0: a monthly payment calculator is needed\n\nInitiator: product owner\nDecision owner: product owner\nStatus: draft\nSource: the product owner’s request\n\n## Problem\n\nPeople choosing a loan want to estimate the monthly payment. There is no calculator yet: to estimate the payment, a person has to work it out on their own.\n\n## Outcome\n\nA loan calculator: a person enters the loan amount, the annual rate and the term in months and gets the monthly payment.\n\n## Boundaries\n\nThe first change includes calculating the monthly payment from the amount, the rate and the term.\nLeft as is: limits on the amount and the term, storage of entered values, fees, insurance, the payment schedule and early repayment — later changes add them.\n\n## Success Measures\n\nWith an amount of 120,000 ₽, a rate of 0% and a term of 12 months, the payment is 10,000 ₽.\nWith an amount of 10,001 ₽, a rate of 0% and a term of 2 months, the payment is 5,001 ₽.\nThe payment is shown in whole roubles.\n\n## Open Questions\n\nThere are no open questions for the first change.',
      },
      {
        label: 'Model prompt · first change',
        content:
          "Read intents/intent-0-monthly-payment.md and prepare only openspec/changes/add-monthly-payment/.\n\nAsk the product owner about every unclear point. Record answers in proposal.md with a link to the intent; leave unresolved points as open questions and do not choose a solution yourself.\nCreate proposal.md and specs/credit-calculator/spec.md with ADDED requirements and scenarios only; each must have a source in the intent or the product owner's answers. There is no main specification yet.\nCreate tasks.md and leave implementation tasks open; do not mark anything complete. Do not create design.md: this request has no connection to an external system.\nDo not change anything outside the change folder. Do not write code; implementation and archiving are later development stages.",
        i18nPre: 'prompt',
      },
    ],
    result:
      'The first change describes the future monthly payment and records sources, answers, and unresolved questions; implementation tasks are open.',
    trouble:
      "If MODIFIED requirements appear, ask the model to replace them with ADDED: there is no baseline yet. If openspec/specs/credit-calculator/spec.md appears, remove the manually created main spec from this draft. If a requirement's source cannot be found, return the question to the product owner; do not substitute numbers from another calculator.",
    advanced: null,
    nextUse: { href: '#step-05' },
  },
];
