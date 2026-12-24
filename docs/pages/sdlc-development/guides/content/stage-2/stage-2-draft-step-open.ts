import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Open the practice reset draft',
    why: 'The model writes fast, but its draft may add extras, miss a case, change numbers or an accepted rule, or contradict the Intent. That is why review is the key skill.',
    actions: [
      'Copy the entire training draft below and use it to replace the contents of <code>specification.md</code> in full in your own course step 2 branch. This is fixed exercise text: everyone gets the same errors.',
      "Save the file in the editor, but don't click Commit yet: first check the draft in the next step. You can use your corporate model instead of the training draft. See the collapsed “✦ With a model” block.",
    ],
    result:
      "specification.md contains the model's full training draft; it has not been accepted yet and needs your review.",
    trouble:
      'If you pasted only part of the text, copy the whole block again, from the heading to the readiness criteria. The file must keep all five sections. If you use your own model, the answer table in the next step does not apply to its text.',
    advanced: null,
    links: [['Corporate model · Kilo in VS Code', '../corporate-resources.html#kilo-vscode']],
    example: {
      label: 'Training model draft · full specification.md',
      content:
        '# Credit calculator\n\n## Goal and scope\n\nThe user gets an approximate monthly payment from the loan amount, the annual rate and the term. Scope: this change covers the annuity payment, a 0% rate, input validation and rounding to the rouble. Left as is: fees, insurance, early repayment and the bank’s payment schedule.\n\n## Requirements and scenarios\n\n### RULES\n\nA positive loan amount, a non-negative annual rate and a positive whole term in months are valid. The calculation runs locally; entered values are not stored or sent.\n\nOn invalid input, the previous result is cleared to “—”, and the message names the invalid field.\n\nBefore a reset, the calculator asks for confirmation. The “Reset” action restores the amount of 3,000,000 ₽, a rate of 15% and a term of 240 months, removes errors and calculates the payment at once. A repeated reset keeps the state after the first reset.\n\nA negative amount, a negative rate, a non-positive term and non-numeric values are also rejected. The result of a valid calculation is rounded to a whole rouble.\n\n### SCENARIOS\n\n| Scenario | Input | Expected result |\n| --- | --- | --- |\n| Regular rate | 3,000,000 ₽; 16%; 240 months | Monthly payment 41,738 ₽ |\n| Zero rate | 120,000 ₽; 0%; 12 months | Monthly payment 10,000 ₽ |\n| Invalid amount | 0 ₽; 16%; 240 months | Amount error, result “—”, no new calculation runs |\n| Invalid term | 120,000 ₽; 0%; 1.5 months | Error at the term field: a positive whole term in months is required; result “—” |\n| Successful calculation → invalid input | First 120,000 ₽; 0%; 12 months, then a term of 1.5 months | First 10,000 ₽, then an error at the amount field and “—” instead of a result |\n| Reset after a calculation | A successful calculation, then “Reset” | Initial values from the rule; no errors; the payment is calculated |\n| Repeated reset | Click “Reset” twice | The state after the first reset is kept; there are no errors |\n\n## Design notes\n\nAt 0%, the payment equals the amount divided by the term. At a positive rate, the annuity formula is used. This document defines the behavior of a learning example; the result is not a bank offer.\n\n## Open questions\n\nThere are no open questions in this exercise.\n\n## Ready when\n\nTo complete the assignment, the document must contain the goal, the scope, valid inputs, scenarios with an expected result and honestly stated open questions. Reviewing the meaning of the document does not prove that the program works. Steps 1–3 prepare the requirements and the OpenSpec change; implementation and automated tests happen only in the separate developer workshop.\n',
    },
    model: {
      prompt:
        'Read specification.md and intents/clear-calculation-result.md in my branch course/your_login/stage-2-reset. Read README.md only if it exists.\nPrepare a complete draft of specification.md: add the “Reset” rule from the same intent and scenarios to verify it. Keep the template sections, the previously accepted error rule, and the five Step 1 scenarios. Do not add a term in years yet; that is Step 3.\nShow the full text; do not change files without my decision. If the intent does not specify an expected outcome, leave a question for a person. Do not give human approval or claim the program has been tested.',
      does: 'Instead of the training draft, it prepares its own full text from Intent 1. Use the company model in Kilo in VS Code; connection details are on the Company Resources page. The answer table applies only to the training draft.',
      check: [
        'Is there anything beyond the Intent?',
        'Is anything missing? Are all promises and checks covered by scenarios?',
        'Do the numbers match the Intent?',
        "Does anything contradict the Intent's rules?",
        'Has anything previously accepted been changed? Why was each “−” line removed?',
      ],
    },
    nextUse: { href: '#step-04' },
  },
];
