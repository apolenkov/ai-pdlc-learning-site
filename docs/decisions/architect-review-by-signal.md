# An architect is called by a signal with an @, the answer is a design.md in the change folder

- Status: accepted by the owner, 16.10.2026
- Context: questions from the course reviewer about when to call in an architect; OpenSpec change
  `require-architecture-review-header`

## Context

By default the architect does not read every specification, and involving them earlier left no record: whether it
stayed off the record, where their decision lives and how the file reaches the repository was unclear. Background:
the free GitLab tier has no approval rules and no auto-reset, an approval is not withdrawn by itself.

## Decision

- The architect does not read every specification. On a signal (data, integrations, security, performance) or a
  dispute the analyst calls them with an `@` mention in an MR comment, naming the signal.
- The header of `specification.md` carries a mandatory "Architecture review" field: `not needed` |
  `requested (<signal>)` | `design.md: <link>`; the standard's validation (`make validate`) requires the field.
- The architect writes `design.md` in the folder of the same change: their own branch off the change branch → an
  MR into the change branch (the "from the step-2 branch into the step-1 branch" pattern); the analyst comments
  on the fit.
- After edits: `push` to the same branch → "Request re-review" → answers in the threads and "Resolve thread" →
  the manager withdraws the approval and approves the latest version again (ask with an `@`).
- Recommendation to teams: turn on "All threads must be resolved" (Settings → Merge requests) — available in Free.

## Consequences

- Acceptance: one manager approval plus comments from the analyst and the tech lead; the architect joins by
  signals.
- A template without the "Architecture review" field fails the standard's validation.
- Films and corporate repositories stay out of the change; links to decisions (`design.md`) are not checked for
  availability.

## Links

- [OpenSpec change `require-architecture-review-header`](https://github.com/apolenkov/ai-pdlc-learning-site/tree/c1c7391/openspec/changes/archive/2026-12-06-require-architecture-review-header), requirements in `openspec/specs/architecture-review/spec.md`
- `standards/sdlc-analysis-standard/templates/specification.md`, `tools/standard-cli.ts`
