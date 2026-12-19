<!-- review-core:start -->

# Review guidelines

Use the review rules from the default branch. Mark a finding `Pre-existing` if the issue was already present in the base revision before the change.

Assign a reviewer in a fresh context, separate from the author. Before merge, a model-authored change is reviewed by a model from a different family.
The reviewer reports findings and the author makes corrections. On a follow-up review, examine the diff since the last reviewed revision.
Allow at most three review rounds. After the third unsuccessful attempt to fix a finding, stop and ask the owner.

Reserve `blocker` and `major` for problems that occur during normal use or an ordinary edit. Deliberately bypassing the project's own tests, such as wrapping a line in `if (false)` or intentionally breaking the code, does not count as a finding. Mention it in at most one line for information.

For each finding, give its severity (`blocker`, `major`, `minor`, or `nit`), `file:line`, the defect, and its impact. Label the evidence as a run or reasoning. End with a verdict.

<!-- project-checks -->

## Project checks

From the root, run `npm ci` and `npm run check`. This covers TypeScript, ESLint and Prettier, ls-lint and folder structure, dependency layers, unused code, duplicates, tests, privacy checks, OpenSpec validation, and the application build. CI runs the same command on manual dispatch (`gh workflow run ci.yml`), plus three more jobs: `npm run test:e2e` (the built page in real Chrome), lychee (local links and anchors) and gitleaks over the full history.
