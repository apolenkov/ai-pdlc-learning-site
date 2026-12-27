# The example check

`check-example.ts` keeps three things in agreement: README, `main` and `example/limit-rows`.
The expected values (branch, section, draft item, final item) live in [`example.json`](example.json).

```text
main      o-------------------o---------------o-------->  intent.md: starting point, no limit
           \                   \ maintainer merges main back (after an intent.md fix)
example     o------o-----------o----------------------->  intent.md: main + final item
            |      |
            |      learner 2: replaces the draft with the final item (after review)
            learner 1: adds the draft item to "Границы"
```

## What it checks

| Check                                                           | Why                                                                                                                                |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| README quotes the draft and the final item, in any quotes       | learners compare their work with these lines                                                                                       |
| `main`: sections present, neither item yet                      | the exercise must start from scratch                                                                                               |
| two learner commits, only `intent.md` touched                   | the lesson teaches edit, review, fix in one request                                                                                |
| learner 1 inserts the draft into the section                    | same                                                                                                                               |
| learner 2 directly follows and replaces that line               | same                                                                                                                               |
| final `intent.md` = `main` + the final item in the section      | the example still matches the current `main`; when `GITHUB_EVENT_NAME=pull_request`, a stale example is only a warning (see below) |
| `main...example`: only `intent.md`, merge base + the final item | the Compare link in README shows exactly one rule                                                                                  |

## Design decisions

- **Data, not prose.** README must quote each item from `example.json` whole, in a matching pair of quotes,
  so rewording README around them does not break CI, while changing an item in one place does.
- **Merge-strategy independent.** Learner commits are found by their author address
  `@example.invalid`, not by position. The final file is checked twice: against the current `main`,
  and against the merge base, as GitHub's three-dot Compare shows it. A squash-merged fix on `main`
  followed by a merge of `main` into the example keeps both green; a cherry-picked fix or a
  maintainer file on the example fails the second check.
- **Warn on a pull request event, fail otherwise.** An `intent.md` fix in `main` always meets an example that has not
  merged `main` yet. When check runs with `GITHUB_EVENT_NAME=pull_request`, that one result is a `WARN`, for any pull request while the example lags, and only while the
  example is still sound against its own merge base (the Compare check passes). On a manual run, a local run and any other event this state fails, so the maintainer merges `main`
  into the example before the next check. A stray file or a cherry-picked
  fix fails everywhere. The workflow itself runs only on manual dispatch.
- **Validated input.** `example.json` is read by `readExample` and `parseExample`: a JSON syntax error, a missing or mistyped field, a target
  section outside the required sections, or equal draft and final items stop the run with `example.json` named
  (and the field, except for a syntax error).
- **Pure checks over a snapshot.** `readSnapshot` does all Git and file I/O; `checkStart`,
  `checkCommits`, `checkResult` and `checkCompare` are pure and unit-tested on line arrays.
  Integration tests build real repositories: a detached merge HEAD as in `pull_request`, a CRLF
  checkout, a squash-merged fix, a cherry-picked fix, a missing branch, a shallow clone, and the
  command line with its exit code.
- **Working tree on `main`.** A local run sees uncommitted edits. Working-tree lines split on `\r?\n`,
  so CRLF checkouts read the same; committed versions are compared byte for byte, so CRLF committed
  to the example fails, as it would show in Compare.
- **A synthetic history.** The root commit of `main` and the two learner commits of the example are
  made for the lesson, not recorded. The root commit of `main` is by `Ученик <student@example.invalid>`; the two learner commits on
  `example/limit-rows` are by `Учебный автор <learner@example.invalid>`. Their author dates (10 and
  11 October 2026) come before their own commit dates (22 November 2026) and before their parent was committed,
  so author dates and the order in `git log` disagree; nothing depends on those dates. The addresses
  use the reserved `.invalid` domain and name no real person. The root commit has an
  `@example.invalid` address too, so the range `HEAD..ref` (what the example adds over the current
  `main`) is what keeps it out of the learner commits.
- **Not a golden patch.** A stored `git diff` would pin the final state but not the two-step story,
  and it would need regenerating after every edit of `intent.md`.
- **Tooling.** TypeScript 7 in strict mode, run by Node.js 26 type stripping. Biome formats the code
  (`npm run format`) and lints it (`npm run lint`, configured in `biome.json`). No runtime dependencies;
  `typescript`, `@types/node` and `@biomejs/biome` are dev-only and kept current by Dependabot with the action pins.

## Limits

- The workflow runs only when dispatched manually (`gh workflow run check.yml`), or locally with
  `npm run check`; a push to `example/limit-rows` does not start it.
- The local check prefers `origin/example/limit-rows` and falls back to the local example branch
  fetched from the archive as described in the [learner README](../README.md#с-чем-сверить-результат).
  An explicit commit SHA passed to `node check-example.ts` selects that commit instead.
- After an `intent.md` fix, merge `main` into `example/limit-rows` and run the workflow on `main`
  once (CONTRIBUTING.md).
- Forks skip CI: after the lesson a learner's `main` already has the limit.

```sh
npm ci
npm run typecheck && npm run lint && npm test && npm run check
```
