import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from './references.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import { model } from './stage-3-review-step-handoff-model.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Record the handoff to step 5 “Product context”',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB:
      '<h4>Option B: course sample</h4><p>The state of main and the actual contents of the upcoming change are already recorded in <code>requirements-traceability.md</code> before review. After acceptance, add the confirmation and a link to the accepted version only in a Jira/MR comment; do not change the table or add an 8/8 transfer note to it.</p>',
    actions: [
      'In VS Code: after Merge, stay on the verified step 3 source branch and check that Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>Expected: a name <code>course/your_login/stage-3-reset-years</code> and no file lines. If there are unknown changes, stop the handoff.',
      'In GitLab: open the accepted MR, check the last reviewed commit on the Commits tab and copy its link. In a comment on your step 3 task in Jira, record the link to the accepted request, the link to the accepted version, the approval of the latest version under the acceptance rule, and that there are no local changes. The version ID is available from the commit link. For exact diagnostics, see the help. After acceptance, do not change the documents in this revision.',
      'In Jira: For step 5 “Product context”, give the organizer the repository, the accepted request with the planning documents, your personal branch, the actual main specifications (an empty set is allowed), all active changes and the traceability table for step 5. The contents were saved before review: for the main path, 7 requirements, 23 scenarios, 12 incomplete tasks and 8/8 transferred. Do not add a new entry to the file after Merge.',
    ],
    why: `The organizer prepares a separate publishable base for step ${courseStepLabel('5')} from the accepted request; the previous branch remains in history. Also hand over <code>add-payment-summary</code>, if you did the optional exercise with the model.`,
    model,
    gitNote: "You don't need a Git command to send links to Jira.",
    result:
      'There is a verifiable planning source for course step 5; all active changes and unfinished tasks are preserved. Planning is not presented as implementation.',
    links: [],
    trouble:
      'If the merge request, the absence of changes in Source Control or the change set is not confirmed, the handoff stops. Without approval, acceptance is pending: first complete <a href="#step-08">step 8</a>. Do not archive an unimplemented change, the file in <code>openspec/specs/</code> do not create it manually — it will be assembled by <code>openspec archive</code> from the accepted change, and do not substitute the service version for the planning result.',
    advanced:
      '<p>If the organizer requested the exact saved version of step 3, check it on your personal source branch. Take the links to the merged MR and the reviewed commit from GitLab; record the SHA — the full version identifier — only in the Jira/MR comment, not in the accepted table.</p><ol><li>In VS Code: check the branch and that Source Control is empty. In the terminal:<pre><code>git status --short --branch</code></pre>Expected <code>course/your_login/stage-3-reset-years</code> with no file lines.</li><li>In VS Code: open the latest commit in the history. More precisely In the terminal:<pre><code>git rev-parse HEAD</code></pre>Compare the full identifier with the last reviewed MR commit. If they differ, do not present the local version as the accepted one.</li><li>In GitLab: copy the links to the accepted MR and its reviewed commit. In Jira, add a comment: <code>Planning source: &lt;REPOSITORY&gt; @ &lt;FULL_SHA&gt;; acceptance: &lt;MR&gt;; no local changes</code>. The documents of the accepted version remain unchanged.</li></ol>',
    example: {
      label: 'Handoff package',
      i18nPre: 'template',
      content:
        'Entry mode: the main route or entry from the course step 3 training sample.\nPlanning source: <REPOSITORY_LINK>, request <STEP_3_REQUEST_LINK> on the personal branch course/your_login/stage-3-reset-years.\nMain specs: the actual set, which may be empty.\nActive changes: add-reset-and-years-term and all subsequent actual changes.\nOn the latest version: one product owner approval and comments from the analyst and tech lead; an architect comment based on the criteria or if there is a dispute. If approval is absent, acceptance is pending.\nImplementation tasks: not performed.',
    },
    figure: {
      html: `<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 202" role="img" aria-labelledby="r3-handoff-t r3-handoff-d" data-narrow="steps"><title id="r3-handoff-t">The handoff preserves the entire spec</title><desc id="r3-handoff-d">The learner hands off the accepted planning version with its provenance, the set of main specs and all active changes; the organizer prepares the step 5 baseline.</desc><defs><marker id="r3-handoff-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Planning source</text><text class="course-figure__small" x="44" y="86">Repository and accepted request.</text><text class="course-figure__small" x="44" y="110">Approval under the acceptance rule.</text><text class="course-figure__small" x="44" y="134">7 / 23 / 12 and the 8/8 carry-over —</text><text data-continues class="course-figure__small" x="44" y="158">only for the main route.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-handoff-arrow)"/><g><rect x="432" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Hand over all files</text><text class="course-figure__small" x="452" y="86">All main specs.</text><text class="course-figure__small" x="452" y="110">All active changes.</text><text class="course-figure__small" x="452" y="134">All open tasks.</text><text class="course-figure__small" x="452" y="158">Payment totals, if added.</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-handoff-arrow)"/><g><rect x="840" y="24" width="336" height="158" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">Next: step 5</text><text class="course-figure__small" x="860" y="86">The organizer prepares step 5.</text><text class="course-figure__small" x="860" y="110">limit-credit-amount · ${courseNames.guides['3-star'].short}</text><text class="course-figure__small" x="860" y="134">Previous folders are kept.</text><text class="course-figure__small" x="860" y="158">The new change comes in step 5.</text></g></svg></div><figcaption>Without the product owner's approval and the required comments, acceptance stays pending. Planning is not presented as implementation.</figcaption></figure>`,
    },
    nextUse: { href: 's4-team.html', label: 'Product team' },
  },
];
