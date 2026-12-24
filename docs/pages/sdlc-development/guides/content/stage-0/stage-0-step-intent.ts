import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from '../references.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Draft the Intent for the change',
    why: 'The Intent (intent.md) answers the questions: what does the person need and why. The analysis course is a standalone training example, not a continuation of the “Intent and plan” course branch: here we write a separate Intent using a short template, without a change plan or measurement fields. The accepted record of that course does not change, and this exercise does not fulfill its change-N. In the working process, instead of a training Intent, the analyst receives a link to the approved MR, the full SHA, the document path and change-N.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="intro-4-title intro-4-desc" data-narrow="steps"><title id="intro-4-title">Draft the Intent for the change</title><desc id="intro-4-desc">There is a substantive Intent linked to the request; the expected result, scope and open questions are clear.</desc><g><rect x="12" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="24" y="48" class="course-figure__title" style="font-size:18px">Issue</text><text x="24" y="78" class="course-figure__small">the person\'s words</text></g><path d="M295.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="310.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="322.5" y="48" class="course-figure__title" style="font-size:18px">Clarifications</text><text x="322.5" y="78" class="course-figure__small">confirmed answers</text></g><path d="M594 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="609" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="621" y="48" class="course-figure__title" style="font-size:18px">Intent</text><text x="621" y="78" class="course-figure__small">coherent Intent</text></g><path d="M892.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="907.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="919.5" y="48" class="course-figure__title" style="font-size:18px">Requirements</text><text x="919.5" y="78" class="course-figure__small">next outcome</text></g></svg><figcaption>There is a substantive Intent linked to the request; the expected result, scope and open questions are clear.</figcaption></figure>',
    },
    actions: [
      'Read the original request and the answers provided for the loan calculator.',
      'In the self-study analysis example, the Intent has five parts: problem, outcome, scope, success signals and open questions. In the header, give the initiator, the decision owner, the status “draft” and the source. The linked template has the same five parts: who is affected goes under “Problem”, and which systems stay unchanged goes under “Scope”. Acceptance of the requirements is recorded separately in an MR at the review and approval step.',
      "Save a separate training document as <code>intents/clear-calculation-result.md</code> in your own analysis exercises folder. Do not overwrite the course's accepted Intent document. Compare your new document with the worked example and explain each difference.",
      'Mark which answers are confirmed by a source. Leave any new assumption as a question; in real work, agree on the meaning with the requester and the decision owner.',
    ],
    result: `The Intent describes the problem without prescribing a solution. It names the outcome, the scope and observable signs of success. Every question has an addressee, and the header names the source of the request. This Intent becomes the input for the requirements in step ${courseStepLabel('1')} and for the review that follows in step ${courseStepLabel('2')}.`,
    trouble:
      'If you lack information for the Intent, list questions for the initiator about the unfilled sections. Check the confirmed answers, then compare your document with the example; do not add answers of your own.',
    advanced: null,
    links: [
      [
        'Request and answers',
        'examples/credit-calculator-intents/request-and-answers.html',
        'request',
      ],
      [
        'Short Intent template for analysis',
        'examples/credit-calculator-intents/intent-template.html',
      ],
      [
        'Annotated Intent',
        'examples/credit-calculator-intents/intents/clear-calculation-result.html',
        'intent',
      ],
    ],
    nextUse: { href: '#step-05' },
    example: {
      label: 'From request to Intent',
      content:
        'Request: after invalid input, the customer still sees the old payment.\nClarification: we remove the payment and explain the error at the invalid field.\nIntent: the customer understands why the calculation did not run and can correct the input.\nSource: the initiator’s answer in the training request.\nQuestion: new calculation methods are not confirmed, so we do not add them to the requirements.',
    },
  },
];
