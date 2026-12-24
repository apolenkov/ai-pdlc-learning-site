import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { acceptanceRule } from './stage-2-acceptance-rule.ts';

export const approval: LearnerStep = {
  title: 'Approval; triggers or a dispute bring in the architect',
  rule: acceptanceRule,
  actions: [
    'In GitLab, select the product owner in Reviewers. Use @ to invite the analyst and tech lead to comment on the MR. To approve the latest version, the product owner clicks <strong>Approve</strong>. The author does not approve their own request; in training, the curator and team members can take these roles. The shared review and acceptance rule is in <a href="#acceptance-rule">the acceptance rule and merge request guide</a>.',
    'In GitLab: check the architect triggers: data, integrations, security, performance or a dispute. For any trigger, mention the architect via @ in an MR comment and state in the specification.md header “Architectural review: requested (trigger)”; without triggers — “not required”. If the analyst and tech lead disagree, mark the “dispute” trigger and call the architect in the same MR thread.',
    'When a trigger applies or there is a dispute, the architect writes <code>design.md</code> — creates a branch from the change branch and opens an MR back into the change branch. The tech lead comments on feasibility; the analyst reconciles <code>design.md</code> with the specification, moves the accepted behavior into specification.md and adds a link to <code>design.md</code> in the header.',
    "In GitLab: intent 1 has none of the four triggers. If there is no dispute either, <code>design.md</code> and the architect's involvement are not needed; approval under the acceptance rule applies.",
    'In VS Code: after the fixes, repeat the diff check and Commit using the commands from <a href="#step-05">of the save step</a>, then press <strong>Push</strong> in Source Control. In the terminal:<pre><code>git push</code></pre>The branch updates in your fork; the existing MR shows the new commit.',
    'In GitLab: in Reviewers, click <strong>Re-request review</strong> for the product owner. Use @ to notify those who commented. Reply in each thread and click <strong>Resolve thread</strong>  (“Resolve thread”) after agreement. Ask the product owner via @ to check the new commit, remove the previous approval and click Approve again if GitLab did not remove it automatically. Confirm approval of the latest MR version: the product owner approves again after edits. A model reply does not close threads or replace approval.',
  ],
  why: 'Every approval must be on the latest version of the edits. Bot comments and approvals of an earlier version do not count.',
  model: {
    prompt:
      'Read specification.md and README.md if it exists; read review/request.md only if that file exists. We are working in my branch course/your_login/stage-2-reset.\nCompare git diff course/your_login/stage-1-error-result...HEAD -- specification.md and the uncommitted changes. The MR already exists; do not create another one.\nCheck 8 scenarios: the 5 from Step 1 and 3 new reset scenarios. “Reset” sets 3,000,000 ₽, 16%, and 240 months; it clears errors and sets the result to “—” without recalculation. Include scenarios after a calculation, after an error, and for a repeated reset.\nReturn findings with the file, location, reason, and proposed change. Do not fix anything without my decision, approve an MR on behalf of people, or claim the program has been tested.',
    does: 'It will read specification.md and the diff of the existing request from the course step 2 branch into the course step 1 branch. Then it will check the eight scenarios and suggest targeted fixes in Ask mode.',
    check: [
      "Check the current course step 2 branch and the existing request from the course step 2 branch into the course step 1 branch. Do not create a new request. Verify the model's answer against the files and the Changes tab.",
      'Accept or reject each comment and give a reason. Apply only the accepted edits and reread the diff in Source Control.',
      'Commit the accepted edits to the same course step 2 branch and push them to the existing Merge Request; make sure it shows the new commit.',
      'After the edits, request a re-review in the MR panel, then reply to and resolve the threads. The product owner approves again, and the analyst and the tech lead comment on the current version. The architect joins if a trigger applies or there is a dispute. The model does not give approval.',
      'If the target branch is wrong or the version is outdated, stop. Record any missing approvals as “pending”. Treat the change as accepted only after the product owner approves and both comments are in.',
    ],
  },
  gitNote: 'You do not need a Git command to approve in GitLab.',
  result:
    'The latest version has one product owner approval, and the comments from the analyst and the tech lead are resolved. The architect joins if a trigger applies or there is a dispute.',
  links: [['GitLab: review', 'https://docs.gitlab.com/user/project/merge_requests/reviews/']],
  trouble:
    "If a reviewer is unavailable, tell the organizer in a Jira issue comment who needs replacing; leave the MR open (do not click Merge). Mark the review as pending; do not create approvals on anyone's behalf.<p>If the dispute remains open, do not Merge. Do not present the model's comment as the architect's decision.</p>",
  advanced: null,
  example: {
    label: 'What people must confirm',
    content:
      'Product owner: “This is what I asked for” — alignment with intent.\nAnalyst: meaning, requirements completeness, and 8 scenarios.\nTech lead: feasibility and verifiability.\nArchitect: when indicators warrant or if there is a dispute; record the decision in design.md.\nThe product owner approves the latest version; after changes, request another review and resolve the comments.',
    i18nPre: 'template',
  },
  mockup: {
    kind: 'gitlab-review',
    title: 'GitLab · ai-pdlc-learning-stage-1 · Merge Request !1',
    reviewers: [
      {
        role: 'Marina Obraztsova',
        state: 'approved',
        note: 'Product owner · “this is what I asked for”',
      },
      {
        role: 'Lada Primerova',
        state: 'pending',
        note: 'Analyst · requirements and eight scenarios',
      },
      {
        role: 'Ilya Maketov',
        state: 'pending',
        note: 'Tech lead · feasibility and testability',
      },
    ],
    caption:
      'In the training example, the product owner has the Approved status; the analyst and tech lead have comments. Intent 1 has no triggers and no dispute, so neither the architect nor design.md is needed. In your own request, check the approval and comments on the latest version under the acceptance rule.',
  },
  figure: {
    html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 518" role="img" aria-labelledby="r2-architect-t r2-architect-d" data-narrow="cards"><title id="r2-architect-t">Triggers? Dispute? → architect</title><desc id="r2-architect-d">Any of the four triggers brings in the architect, even without a dispute. If there are no triggers, check whether the analyst and the tech lead disagree. The architect records the decision in design.md. After the edits, the product owner approves again and the comments are resolved.</desc><defs><marker id="r2-architect-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="450" height="130" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">Any triggers?</text><text class="course-figure__small" x="36" y="80">Data · integrations</text><text class="course-figure__small" x="36" y="104">Security · performance</text><text class="course-figure__small" x="36" y="128">Any trigger requires the architect</text></g><path d="M466 85L684 85" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-architect-arrow)"/><text class="course-figure__small" x="575" y="67" text-anchor="middle">Yes</text><g id="r2-architect-joins"><rect x="684" y="20" width="500" height="130" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="704" y="52">The architect joins</text><text class="course-figure__small" x="704" y="80">Even without a dispute</text><text class="course-figure__small" x="704" y="104">Decision → design.md alongside</text><text class="course-figure__small" x="704" y="128">After edits, get approval and comments again</text></g><path d="M241 150V222" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-architect-arrow)"/><text class="course-figure__small" x="260" y="180">None</text><g><rect x="16" y="222" width="450" height="82" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="254">Analyst and tech lead disagree?</text><text class="course-figure__small" x="36" y="282">Is there a dispute over the requirements or the solution?</text></g><path d="M466 263H934V150" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-architect-arrow)"/><path d="M241 304V392" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r2-architect-arrow)"/><text class="course-figure__small" data-returns="r2-architect-joins" x="952" y="210">Yes</text><text class="course-figure__small" x="260" y="358">No</text><g><rect x="16" y="392" width="1168" height="106" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="36" y="424">One approval and two comments are enough</text><text class="course-figure__small" x="36" y="452">Product owner — approval · Analyst, Tech lead — comments</text><text class="course-figure__small" x="36" y="476">Intent 1: no triggers; no dispute means no design.md</text></g></svg></div><figcaption>The architect joins when a trigger applies or when the analyst and tech lead disagree; the architect settles the dispute. After edits based on their decision, the product owner approves again and the comments are resolved.</figcaption></figure>',
  },
  nextUse: { href: '#step-08' },
};
