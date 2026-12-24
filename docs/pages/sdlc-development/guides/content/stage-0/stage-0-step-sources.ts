import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Where the meaning, requirements and status are stored',
    why: 'In our training process, the task holds the status and the discussion, the Intent holds what is needed and why, and the Spec holds the behavior. Links connect them. Another team may organize its sources differently, so name the source explicitly.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="intro-3-title intro-3-desc" data-narrow="steps"><title id="intro-3-title">Where the meaning, requirements and status are stored</title><desc id="intro-3-desc">Sources are named and linked; the discussion, the prepared document and the accepted version are kept distinct.</desc><g><rect x="12" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="24" y="48" class="course-figure__title" style="font-size:18px">Issue</text><text x="24" y="78" class="course-figure__small">source</text></g><path d="M295.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="310.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="322.5" y="48" class="course-figure__title" style="font-size:18px">Intent</text><text x="322.5" y="78" class="course-figure__small">meaning</text></g><path d="M594 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="609" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="621" y="48" class="course-figure__title" style="font-size:18px">Requirements</text><text x="621" y="78" class="course-figure__small">behavior</text></g><path d="M892.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="907.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="919.5" y="48" class="course-figure__title" style="font-size:18px">Task</text><text x="919.5" y="78" class="course-figure__small">status and links</text></g></svg></figure>',
    },
    actions: [
      'State where your team stores the original request, the agreed meaning, the requirements and the status.',
      'Link the task to a specific version of the document; in the document, cite the source of the request.',
      'If the review clarified the behavior, add the agreed clarification to the requirements before the new version is accepted.',
    ],
    result:
      'Sources are named and linked; the discussion, the prepared document and the accepted version are kept distinct.',
    trouble:
      "If sources conflict, find the link to the original request and the latest confirmed decision with its date. Mark any unconfirmed version with a question. Don't pick a decision by the page date alone.",
    advanced: null,
    links: [],
    nextUse: { href: '#step-04' },
  },
];
