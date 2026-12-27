import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../course-names.json' with { type: 'json' };

const verificationExample = `# Verification: limit-credit-amount

Checked part: amount boundaries for the loan.
Example question: which checks prove the amount boundaries of 10 000 and 100 000 000 ₽ inclusive?
Requirement: openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md.
Design: design.md, ADR-001 — the page checks the amount itself using the limits from the service.
The revision and the run are educational and invented; the SHA is full, 40 characters.
Revision: 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a.

## Checks

| Requirement | Condition | Data | Expected result | Where checked | Outcome at the revision |
| --- | --- | --- | --- | --- | --- |
| Amount range | Lower boundary included | 10 000 ₽; 0%; 1 month | Payment 10 000 ₽, no error | automated test | passes, 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a |
| Amount range | Upper boundary included | 100 000 000 ₽; 0%; 1 month | Payment 100 000 000 ₽, no error | automated test | passes, 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a |
| Amount range | Invalid input: below minimum | 9 999 ₽; 0%; 12 months | Error and “—” instead of every result | automated test | passes, 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a |
| Amount range | Invalid input: above maximum | 100 000 001 ₽; 0%; 12 months | Error and “—” instead of every result | manually, npm run dev | passes, 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a |
| Amount range | Bank system failure | bank system unavailable | Not specified by the requirements: a question for the product owner; we do not run the check | — (after the product owner answers) | open question |

## Intentional code error

With one edit, introduce an intentional error in the code: weaken the lower boundary, and 10 000 ₽ starts being rejected. The automated test for 10 000 ₽ fails. Revert the erroneous edit — the test passes again.

## Recheck

Revisit if: the code revision or the accepted requirement changes, or when the product owner answers about the bank system failure.`;

const verificationTemplate = `# Verification: limit-credit-amount

Checked part: <clearing results on an error after a successful calculation and restoring them after correction>.
Task question: what happens to the results on an error after success and after correction?
Requirement: openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md.
Revision: <full SHA from git rev-parse HEAD>.

## Checks

| Requirement | Condition | Data | Expected result | Where checked | Outcome at the revision |
| --- | --- | --- | --- | --- | --- |
| <requirement name> | <condition> | <data> | <expected result from the requirement> | automated test or manually, npm run dev | <outcome at the revision> |
| <requirement name> | <condition: invalid input> | <data> | <expected result from the requirement> | <where checked> | <outcome at the revision> |
| <requirement name> | <condition: bank system failure> | <data> | <expected result from the requirement or a question for the product owner> | <where checked> | <outcome at the revision> |

## Intentional code error

With one temporary edit, introduce an intentional error in the code: <what behavior is broken>. Run npm run check: the test fails. Revert the erroneous edit — the test passes again. If the test does not fail, there is no automated test for this behavior: record that and check manually.

## Recheck

Revisit if: the code revision or the accepted requirement changes, or when the product owner answers about the bank system failure.`;

export const stage: LearnerGuide = {
  title: courseNames.guides.testing.title,
  summary:
    'You will build a verification plan for limit-credit-amount in verification.md from the accepted requirements and show what the result proves at the revision.',
  output:
    'File openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/verification.md: checks for clearing results on an error after success and restoring them, and the outcome at the revision; the intentional code error is described.',
  learning: [
    'Turn a requirement into checks with data and an expected result.',
    'Tie each outcome to a code revision.',
  ],
  application:
    'For one requirement of your own, write the boundary, invalid input, external failure, and where each is checked.',
  check: [
    {
      id: 'verification-columns',
      text: 'Does every check in verification.md have a requirement, condition, data, expected result, where it is checked, and an outcome at the revision?',
    },
    {
      id: 'expected-from-requirement',
      text: 'Is the expected result taken from the requirement, not from a model answer or code, and for the checks that are performed, is it stated where they run — automated test or manually?',
    },
    {
      id: 'core-cases-checked',
      text: 'Are a successful calculation, clearing all results on an invalid input after success, and restoration after correction checked, while the bank system failure is recorded separately?',
    },
    {
      id: 'failure-question-recorded',
      text: 'For an external system failure, is the behavior not invented but recorded as a question for the product owner?',
    },
    {
      id: 'intentional-code-error',
      text: 'Is the intentional code error described: break the code with one edit, see the test fail, and revert the erroneous edit; and if the test did not fail, record that there is no automated test and check manually?',
    },
  ],
  checkAnswer:
    '<p><strong>Worked answer.</strong> In the task we check clearing results on an error and restoring them after correction. A successful calculation 10 001 ₽, 0%, 2 months gives a payment of 5 001 ₽, a total of 10 001 ₽, and an overpayment of 0 ₽. An invalid input 9 999 ₽ gives an error and “—” instead of every result; after correcting to 10 001 ₽ the calculation returns.</p><p>The outcome is tied to the revision from <code>git rev-parse HEAD</code>. The bank system failure is a question for the product owner.</p><p>For an intentional error in the code, weaken the clearing of one result with one edit and see <code>npm run check</code> fail. Then revert the erroneous edit. If the test did not fail, record that there is no automated test and check manually.</p>',
  tools: ['VS Code', 'Git', 'Node.js 26 LTS', 'OpenSpec CLI', 'Markdown'],
  roles: [
    'The quality engineer (QA) confirms that the checks are sufficient and the outcome; the analyst confirms the accepted requirements; the developer runs the checks and saves the output.',
    'The model (AI), on request, prepares only a draft table from your facts and the template; it does not change files without your command.',
  ],
  corporate: 'OpenSpec validate accepts verification.md in the archive.',
  workaround:
    'If the code or requirements are unavailable, fill in the template from the facts and mark unverified rows and questions.',
  steps: [
    {
      title: 'Verification plan in verification.md',
      why: 'The developer says “it works”. The product owner asks whether 9 999 ₽ still shows the old payment. A table with data, expected result and revision answers that.',
      actionHeadings: { 1: 'Your task' },
      exampleBeforeTask: true,
      links: [
        [
          'ISTQB: boundary value analysis (Syllabus)',
          'https://www.istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf',
        ],
        ['Node.js: the node:test runner', 'https://nodejs.org/api/test.html'],
      ],
      actions: [
        'Use the date from the archive folder name for YYYY-MM-DD. Open the accepted change: <code>openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md</code> and <code>tasks.md</code>. Take the part about clearing results on an error after success and restoring them after correction. Requirements are in <a href="examples/credit-calculator-intents/intent-2-credit-limit.html">intent “Amount limit from the bank system”</a> (<a href="examples/credit-calculator-intents/intent-2-credit-limit.md" download>Download .md</a>).',
        'Decide yourself what the result proves. Task question: what happens to the results on an error after success and after correction? The diagram and example cover another part of the change; do not copy their rows into your file. Open your <code>verification.md</code> in the change folder: keep what is already written and add the missing rows from the template. If the file does not exist, create it from the template. Do not change other files or the code yet.',
        'Fill in the rows from the requirement: take the expected result from the requirement, not from a model answer or code; state the condition, data, where it is checked (automated test or manually) and the outcome at the revision. Do not invent behavior for an external system failure: if the requirements do not specify it, record a question for the product owner. Add a line with a link to design.md and its ADR.',
        'Check at the code revision. In VS Code open the code folder. In the terminal:<pre><code>git rev-parse HEAD</code></pre>Write the full SHA in <code>verification.md</code>. Install the dependencies of this revision:<pre><code>npm ci</code></pre>Expect the install to finish without errors; then run the automated tests:<pre><code>npm run check</code></pre>In the outcome column in <code>verification.md</code> write the summary line of the test run, not the whole output. Then:<pre><code>npm run dev</code></pre>check the scenario in the browser manually.',
        'Check an intentional error in the code: with one temporary edit break the clearing of one result in the code, for example the overpayment. Run:<pre><code>npm run check</code></pre>If the test fails, revert the erroneous edit — the test passes again. If the test does not fail, there is no automated test for this behavior: check manually in the browser. Record the result in the “Intentional code error” section. Check the change with the file in OpenSpec:<pre><code>npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta</code></pre>Expected: the summary line shows <code>0 failed</code>; the command checks form, not the meaning of the evidence.',
      ],
      example: {
        label: 'Example · verification.md for amount boundaries (learning)',
        i18nPre: 'template',
        content: verificationExample,
      },
      examples: [
        {
          label: 'Template · verification.md (complete your file)',
          i18nPre: 'template',
          content: verificationTemplate,
        },
      ],
      result:
        'In <code>openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/verification.md</code> every check has an outcome at the revision.',
      trouble:
        'If the expected result is not in the requirement, it is a question for the product owner. Do not mark an unconfirmed check as passed; repeat it after a code change.',
      advanced: null,
      figure: {
        html: '<figure class="course-figure course-figure--wide course-figure--long"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="Diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1320 200" role="img" aria-labelledby="test-fig-t test-fig-d" data-narrow="steps"><title id="test-fig-t">Example: from requirement to outcome at the revision</title><desc id="test-fig-d">Example verification plan: the accepted requirement gives the condition and data, the expected result, where the check runs — automated test or manually — and the outcome at a specific revision. An external system failure remains a question for the product owner.</desc><defs><marker id="test-fig-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="6" y="24" width="236" height="152" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="32" y="50">Requirement</text><text class="course-figure__small" x="32" y="82">spec.md</text><text class="course-figure__small" x="32" y="104">10&nbsp;000 and</text><text data-continues class="course-figure__small" x="32" y="126">100&nbsp;000&nbsp;000&nbsp;₽</text></g><path d="M242 100H266" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#test-fig-arrow)"/><g><rect x="274" y="24" width="236" height="152" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="300" y="50">Condition and data</text><text class="course-figure__small" x="300" y="82">boundary</text><text class="course-figure__small" x="300" y="104">invalid input</text><text class="course-figure__small" x="300" y="126">system failure</text></g><path d="M510 100H534" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#test-fig-arrow)"/><g><rect x="542" y="24" width="236" height="152" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="568" y="50">The expected</text><text data-continues class="course-figure__title" x="568" y="70">result</text><text class="course-figure__small" x="568" y="98">from the requirement</text><text class="course-figure__small" x="568" y="120">not from code</text><text data-continues class="course-figure__small" x="568" y="142">and not from a model</text></g><path d="M778 100H802" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#test-fig-arrow)"/><g><rect x="810" y="24" width="236" height="152" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="836" y="50">Where checked</text><text class="course-figure__small" x="836" y="82">automated test</text><text data-continues class="course-figure__small" x="836" y="104">or manually</text><text class="course-figure__small" x="836" y="126">npm run dev</text></g><path d="M1046 100H1070" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#test-fig-arrow)"/><g><rect x="1078" y="24" width="236" height="152" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="1104" y="50">Outcome at revision</text><text class="course-figure__small" x="1104" y="82">full SHA</text><text class="course-figure__small" x="1104" y="104">passes</text><text data-continues class="course-figure__small" x="1104" y="126">or an open question</text></g></svg></div><figcaption>Example: from requirement to outcome at the revision.</figcaption></figure>',
      },
      nextUse: { href: 'r1-release.html', label: 'Release decision' },
    },
  ],
};
