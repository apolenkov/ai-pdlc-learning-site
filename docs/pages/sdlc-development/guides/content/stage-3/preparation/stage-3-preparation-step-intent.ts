import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Open the Intent and the task for course step 3',
    why: 'A single Intent preserves the meaning of the request throughout the route. The reviewed course step 2 requirements are the baseline version that must be carried over without loss.',
    actions: [
      'Read your intent and the accepted result of course step 2. Name the part about the term in years and the source of the answer; do not create a new intent just to move on to course step 3.',
      'In the browser, open the task assigned to you personally in your team\'s project. If there is none, create a task with the agreed parent and the title "Move the specification to OpenSpec and add a term in years", and assign it to yourself. In the Jira task creation form (Create Issue), set the type to Task, fill in Summary (the title) and the description, and leave Priority as Medium. The Assignee is you.',
      'Keep the status, discussion and link to the change in Jira. For now, keep the link to the accepted course step 2 request. After you create the course step 3 request, replace it with a single link to the Merge Request (MR).',
      'Check that you are signed in and open your existing working copy from course steps 1–2 in VS Code — the repository folder on your computer.',
    ],
    result:
      'Jira links the accepted result of course step 2 to the result of course step 3: requirements and a plan without implementation.',
    links: [],
    trouble:
      'If the task or the parent is not defined, save the link and the branch for the organizer; do not insert a random Jira key, and do not declare a future feature implemented.',
    advanced: null,
    example: {
      label: 'Link to the Jira issue',
      content:
        'Jira: one link to the request with add-reset-and-years-term.\nIn proposal.md: Intent 1, the accepted Step 2 request, branch course/your_login/stage-2-reset.\nOutput: proposal.md, the requirements diff, tasks.md, and the traceability table; design.md when indicators apply.\nCode does not change, and implementation does not start.',
      i18nPre: 'template',
    },
    figure: {
      html: '<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="r3-input-title r3-input-desc" data-narrow="steps"><title id="r3-input-title">Entering step 3: the intent and the verified result of step 2</title><desc id="r3-input-desc">The accepted requirements and the same Intent become the sources for the OpenSpec set.</desc><g><rect x="12" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="24" y="48" class="course-figure__title" style="font-size:18px">Intent</text><text x="24" y="78" class="course-figure__small">agreed meaning</text></g><path d="M295.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="310.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="322.5" y="48" class="course-figure__title" style="font-size:18px">Step 2</text><text x="322.5" y="78" class="course-figure__small">eight scenarios</text></g><path d="M594 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="609" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="621" y="48" class="course-figure__title" style="font-size:18px">Step 3</text><text x="621" y="78" class="course-figure__small">transfer and term in years</text></g><path d="M892.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="907.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="919.5" y="48" class="course-figure__title" style="font-size:18px">Handoff</text><text x="919.5" y="78" class="course-figure__small">sources and version</text></g></svg><figcaption>The accepted requirements and the same Intent become the sources for the OpenSpec set.</figcaption></figure>',
    },
    nextUse: { href: '#step-02' },
  },
];
