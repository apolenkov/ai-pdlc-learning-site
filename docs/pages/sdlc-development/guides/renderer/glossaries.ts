import type { GuideId } from '../../../../../scripts/learner-guide-types.ts';

export const submissionNotes: Record<GuideId, string> = {
  architecture:
    'The design.md file in the limit-credit-amount change folder: two options, criteria, decision, consequences, and a check; status “proposed” until the architect approves it.',
  delivery:
    'Links to the code and task MRs and a separate archive MR in the main branches of the personal forks, full SHA values, and actual evidence of the checks. The workshop is not part of analysis course acceptance.',
  testing:
    'File verification.md in the limit-credit-amount change folder: verification plan for clearing results and restoring them, the outcome at the revision, a question for the product owner about the bank system failure, and a description of an intentional error in the code.',
  release:
    'File release.md in the limit-credit-amount change folder: version and full SHA, learning environment, checks before release with a link to verification.md, post-release check, who decided, return condition, tested way back, and decision: continue the release or stop and go back.',
  observation:
    'File observation.md in the limit-credit-amount change folder: outcome from the intent, measure, source of the number, baseline value, target, when and who looks, what was observed, another explanation with a check, decision, and new intent.',
  '4-team':
    'An understanding of the target picture: roles and approval, repository layout, permissions and the MR template. There is nothing to submit.',
  '4-new':
    'The meta-repository environment and the accepted add-monthly-payment: only credit-calculator ADDED requirements, answers and open questions for the product owner in proposal.md, open implementation tasks in tasks.md. The current version needs one approval from the product owner and comments from the analyst and tech lead; code and archive belong to the development stage.',
  '0': 'Explain the path from a request to an agreed result.',
  '0a': 'On your computer: intent.md and four history entries. In GitLab: a link to one accepted Merge Request, plus the shared version pulled to your computer. If you skipped the GitLab part, report only the result on your computer.',
  '1': 'Your own branch with the refined specification.md and a new error scenario. Add to Jira a link to the result and only the checks you actually performed.',
  '2': 'The cumulative specification.md keeps the five course step 1 scenarios and adds three reset scenarios. In Jira, record an MR into the personal course step 1 branch, one product owner approval, and comments from the analyst and the tech lead on the current version. The architect comments only if a trigger applies or there is a dispute. State the final branch state for step 3, “Change with OpenSpec”.',
  sdd: "Outcome: an understanding of the SDD approach, the OpenSpec file map, the analysis standard's rules and the course route; there's no practice or Git here.",
  '3': 'In Jira — only the link to the request into your personal target branch. On the current version — one approval from the product owner and comments from the analyst and tech lead. The architect comments when the review criteria call for it or when there is a dispute. Without the required approval, acceptance stays pending. The organizer gets the exact version from the accepted request.',
  '3-star':
    'The agreed limit-credit-amount in Store, every actual inherited Change, the setup report and a link to the current MR to the assigned base. The code was not changed.',
  i1: "Opening sections of intent.md: “Problem”, “Outcome”, and “Success Measures”. The problem is in the user's words, and the impact has a number with a check date or a measurement method.",
  i2: 'Completed “Boundaries” and “Open questions” sections and header; each question has an addressee and a source.',
  i3: 'The “Change Plan” and “Risks” sections: lines with the identifiers change-1…, and a fallback for each risk.',
  i4: 'An accepted intent.md: both checks passed, comments resolved, one approval from the product owner, and a handoff to analysis with the revision.',
  '4-legacy':
    'Accepted baseline-current-state: ADDED requirements for three components, resolved discrepancies, open questions in proposal.md and confirmed checks in tasks.md. After acceptance, the developer or organizer archives it.',
};

export { beginnerGlossaries } from './glossaries/beginner.ts';
