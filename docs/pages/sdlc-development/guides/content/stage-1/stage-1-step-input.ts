import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Input: Intent and personal issue',
    why: 'The accepted Intent preserves the meaning of the request. Step 1 “Requirements in Git” refines its first part: the result on invalid input; the reset comes in course step 2, and the term in years in course step 3.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="r1-input-title r1-input-desc" data-narrow="steps"><title id="r1-input-title">Intent → testable behavior</title><desc id="r1-input-desc">One Intent defines the need; step 1 formulates the error rule and the test scenario.</desc><g><rect x="12" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="24" y="48" class="course-figure__title" style="font-size:18px">Intent</text><text x="24" y="78" class="course-figure__small">clear result</text></g><path d="M295.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="310.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="322.5" y="48" class="course-figure__title" style="font-size:18px">Refinement</text><text x="322.5" y="78" class="course-figure__small">what happens on error</text></g><path d="M594 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="609" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="621" y="48" class="course-figure__title" style="font-size:18px">Requirement</text><text x="621" y="78" class="course-figure__small">observable rule</text></g><path d="M892.5 64h12m-5-5 5 5-5 5" stroke="#216650" fill="none"/><g><rect x="907.5" y="18" width="280.5" height="96" rx="12" fill="#fffdf8" stroke="#216650"/><text x="919.5" y="48" class="course-figure__title" style="font-size:18px">Scenario</text><text x="919.5" y="78" class="course-figure__small">data and result</text></g></svg><figcaption>One Intent defines the need; course step 1 formulates the error rule and the test scenario.</figcaption></figure>',
    },
    actions: [
      `Open your own Intent from the preparation “Why change the process”. If you are starting directly with course step 1, first draft it from the request and answers; use the worked example to check yourself.`,
      'Name the Problem, Boundaries, and Success Measures of the first part; check that every expectation has a source.',
      "In corporate Jira, open the issue assigned to you personally in your team's project. If there is none, create a personal issue following the training project rules; keep the status, the discussion and a link to your version of the requirements in it. Jira issue creation form (Create Issue): type Task, fill in Summary (the title) and the description, leave Priority at Medium; the Assignee is you.",
    ],
    result:
      'A substantive Intent with a source has been prepared; your personal task is linked to your course step 1 work.',
    trouble:
      '<p>If there is no issue, set the course training epic as the parent. Use the title “Clarify the credit calculator result behavior on error”. Use this description: “Goal: clarify the error rule and add a scenario for the transition from a successful calculation to an error. Result: specification.md in your own branch and a link to it”. Check <code>Assignee</code> — your corporate account.</p><p>If Jira opens but your team\'s project is unavailable or you cannot create an issue, contact any project administrator (<a href="../corporate-resources.html#jira">how to get access</a>). If you can open the project but cannot find the training epic, ask the organizer which epic to use. Do not create a new epic or duplicate an issue already assigned to you.</p><p>If the meaning is unclear, ask the product owner; agree on the clarification and save it in the same Intent.</p>',
    advanced: null,
    links: [
      [
        'Request and answers',
        'examples/credit-calculator-intents/request-and-answers.html',
        'request',
      ],
      [
        'Annotated Intent',
        'examples/credit-calculator-intents/intents/clear-calculation-result.html',
        'intent',
      ],
    ],
    nextUse: { href: '#step-02' },
  },
];
