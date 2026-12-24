import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Why step 5 “Product context” is needed: problem → goal',
    actions: [
      'Find five signs of the target picture:<ul><li><a href="#step-03">one source for each kind of information</a></li><li><a href="#step-04">approval on a specific version</a></li><li><a href="#step-02">the model sees the same context as people</a></li><li><a href="#step-05">a “requirement → code → release” chain with full version IDs (SHA is the version ID in Git)</a></li><li><a href="#step-04">rules are written in the repository and the MR template; GitLab checks what it can</a></li></ul>',
      'Ask yourself which team member needs which part of the picture. The next step shows the roles.',
    ],
    why: 'While requirements sit in documents and emails, people have to retell them and versions get lost. A meta-repository turns each requirement into a single verifiable file with history and ties approval to a version.',
    result:
      'You can explain why a product meta-repository is needed and what changes for the team.',
    trouble:
      'If the picture seems far from practice, go to step 2. The roles show who does what as early as step 5 of the course.',
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 12 1200 204" role="img" aria-labelledby="was-t was-d" data-narrow="steps"><title id="was-t">Problem → goal: from emails and documents to a meta-repository</title><desc id="was-d">Left: scattered documents retold to the developer. Right: the product meta-repo in Git, a merge request approved on a specific version and pinned code versions.</desc><defs><marker id="was-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="516" height="180" rx="12" fill="#fbf1df" stroke="#a86716" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Problem</text><text class="course-figure__small" x="44" y="86">Requirements in Word, Confluence and emails.</text><text class="course-figure__small" x="44" y="110">The developer retells and guesses,</text><text data-continues class="course-figure__small" x="44" y="134">what was agreed.</text><text class="course-figure__small" x="44" y="158">There are several versions but no history.</text><text class="course-figure__small" x="44" y="182">Approval not tied to a version.</text></g><path d="M540 114H660" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#was-arrow)"/><g><rect x="660" y="24" width="516" height="180" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="680" y="56">Goal</text><text class="course-figure__small" x="680" y="86">Product meta-repository in Git:</text><text class="course-figure__small" x="680" y="110">intents/ and openspec/ are in one place (in the training example).</text><text class="course-figure__small" x="680" y="134">A change is one MR with approval on a version.</text><text class="course-figure__small" x="680" y="158">Code is in service repositories, and versions are identified by SHA.</text><text class="course-figure__small" x="680" y="182">Jira holds only the status and links.</text></g></svg></div><figcaption>One source for each kind of information: it is easier for both people and the model to work with the same context.</figcaption></figure>',
    },
    nextUse: { href: '#step-02' },
    links: [],
    advanced: null,
    screenshots: [],
  },
];
