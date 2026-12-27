# Quality checks run automatically and fail the job

- Status: accepted 15.10.2026
- Context: a quality review of the repository along a set of internal rubrics

## Change of 25.12.2026: the weekly bug and vulnerability scan

At the owner's request of 25.12.2026 `codeql.yml` starts by itself once a week (cron `37 4 * * 1`), so
only the bug and vulnerability scan runs on its own. Every other workflow stays on manual
`workflow_dispatch`: nothing starts on a pull request or a push. The workflow `stages.yml` stays
disabled on GitHub.

## Change of 26.12.2026: the tests run in three parts, coverage is checked over all of them

The part `tests` no longer fitted into 10 minutes. The parts `tests-1`, `tests-2` and `tests-3` replace it:
`node --test-shard` deals the sorted list of test files out in turn, so a new file joins a part by itself. Each part
keeps its raw coverage data in `coverage/parts/` with the commit it ran on and must run at least 450 tests. The part
`coverage` merges the data and checks the floors of `.c8rc.json`. It refuses when a part did not run or failed, when
its data is from another commit, and when the tree has uncommitted changes. `check:full` runs two lanes side by side:
the tests parts with `coverage`, and `stages` with `site`.

## Change of 24.12.2026: the full run split into 10-minute parts

The full run `npm run check:full` is split into the named parts `tests`, `stages`, `site` (the list and the
commands are in `.full-parts.json`): tests with coverage, tests of the learning kits, and the site build with the
artifact checks. Each part takes at most 10 minutes and can run alone (`npm run check:full:<part>`); `check:full` and
the local `pre-push` run checks two at a time — the parts share no build folder, temporary files or ports. The
list of checks and tests did not change: the parts follow the old steps of the full run exactly, and
`scripts/gates/check-full-parts.test.ts` proves it.

The [current contribution guide](../../CONTRIBUTING.md#steps) sets a target of 10 minutes per part, with no timeout at that mark.

## Change of 24.12.2026: the full run is faster, mutations run separately

The full run processes test files four at a time and must finish within 10 minutes (15 under load). The
three mutation runs moved out of the full run into `npm run check:mutation`; before a pull request it is required
when a file listed in `mutate` of any `stryker*.json`, its tests or the `stryker*.json` itself changed. The rule
rests with the author and the reviewer; no hook checks it.

## Change of 23.12.2026: no required statuses

The `main` branch rules no longer require the `build` status: the checks on GitHub do not start on their own, so
the status never appeared. The workflows `stages.yml` and `codeql.yml` are disabled on GitHub; enable one before
running it, for example `gh workflow enable stages.yml`. Before a merge the maintainer runs `npm run check:full`
on their own Mac.

## Change of 22.12.2026: the full run is local, publication is manual

Since 20.12.2026 the repository workflows run only by manual `workflow_dispatch`; nothing starts on a pull
request, a push or a schedule. The maintainer no longer runs the checks on GitHub: the full run is
`npm run check:full` on their own Mac. `checks.yml` repeats the source checks by hand and checks commit messages
over an explicit `from`–`to` range, including the heavy `mutation` job. Publishing `pages.yml` is manual too: from
`main` it builds and deploys the site, and its job `build` gives the required status `build`. `codeql.yml` runs
only by hand; the automatic CodeQL setup in GitHub was turned off on 22.12.2026. The workflow `pr-title.yml` and
the file `renovate.json` were removed: the pull request title is no longer checked automatically, `commitlint`
checks commit messages, and dependency updates are led by the agents and Dependabot
(`.github/dependabot.yml`). The local `pre-push` and `commit-msg` stay.

## Change of 16.12.2026: GitHub checks only by hand, when needed

At the owner's request of 16.12.2026 checks stopped starting on their own. The `push` and `schedule` triggers
were removed from `.github/workflows/checks.yml`; the workflow runs on `pull_request` and manually through
`workflow_dispatch`. On a pull request the required job `source-checks` runs; the heavy job `mutation` (three
Stryker mutation runs) starts only by hand. The required job names `source-checks`, `commitlint`, `build` are
kept. Publishing `.github/workflows/pages.yml` and the title check `.github/workflows/pr-title.yml` did not
change; the local `pre-push` stays. Checks without a required status in GitHub Actions run only by hand,
when needed.

## Change of 06.12.2026: checks go back into CI, now in GitHub Actions

The repository moved to GitHub (change `publish-public-github`). The GitLab pipeline the sections below talk
about no longer exists. An open repository needs the result of the checks for every SHA, and `pre-push` does not
fire for edits in the web editor, in a fork or with `git push --no-verify`. So the workflow
`.github/workflows/checks.yml` repeats, on every pull request and on `main`, the source checks of `pre-push`:
gitleaks over history and tree, audit, ESLint, Prettier, types, module layers, OpenSpec and tests with coverage
floors. This is the job `source-checks` of the `source-quality` specification. On a pull request commitlint
checks its commits, and the workflow `pr-title.yml` checks the title and repeats the check on every pull request
edit. The three mutation gates run in a neighbouring job, each takes a few minutes. The `corp-guard` stop list is
private, so that check stays in the local hooks. The workflow `pages.yml` builds the site with the films, checks
the published files and publishes them. The local `pre-push` stays: it catches a mistake before the push. The
decisions of 20.10 and 27.10 to remove checks and builds from CI were about GitLab runners and do not apply here.
Since 16.12.2026 the `push` and `schedule` triggers are removed and the job `mutation` runs only by hand (see the
section above).

## Changes of 20.10.2026 and 27.10.2026 (GitLab)

By the owner's decision the checks moved from CI into the regular Lefthook `pre-push`: secret scanning of history,
tree and build, audit, lint, module layers, formatting, types, OpenSpec, tests with coverage and the mutation
gates. Their floors were kept. On 27.10.2026 the site build was removed from GitLab CI too: the site was built
locally with `npm run build:site`, and the same build is part of `pre-push`. Only the manual Pages deployment
stayed in CI. The original decision is preserved below; its requirements about where the checks run were replaced
by these changes.

## Context

Before this decision CI ran the checks by hand on a merge request, lint and formatting were missing, dependency
vulnerabilities were not checked, and the tests had no independent control of their strength.

## Decision

- `source-checks` runs automatically on every merge request and on the main branch and includes gitleaks,
  `npm audit --audit-level=high`, ESLint, Prettier, types, strict OpenSpec validation, the tests and the site build.
- `audit:high` fails both on a found vulnerability and on an unreachable registry (fail-closed); the behavior is
  proven against a loopback registry in `scripts/gates/audit-gate.test.ts`.
- The Stryker mutation gate on the calculator (`mutation:credit`) blocks the merge request below a score of 70.
- `test:coverage` (c8 with `--all`) counts an unloaded production file as covered at 0% and fails below the floors
  in `.c8rc.json`; test supports (`*-test-support.ts`, `learner-guide-contract*.ts`) and type-only files stay out
  of the report. The floors sit just under the measured value and rise with the coverage.
- `npm run layers` (dependency-cruiser) fails on cycles, runtime imports from `scripts` into browser code, tests
  imported by production code and unresolvable imports.
- The local `pre-commit` runs lint and the format check before typecheck; the hooks are not bypassed.
- Agents do the dependency updates; a scheduled Renovate run with a CI token was not introduced (the owner's
  decision).

## Consequences

- In CI on a root runner six tests with permission limits (`chmod`) are skipped (`skipped 6`): root ignores file
  permissions. Locally they pass.
- The check takes about 1.5–2 minutes; widening the mutation gate to other modules is a separate decision.
- The GitLab setting "the pipeline must be green" is off by the owner's decision: a red job does not by itself
  block a merge, the merge discipline does. Turning the setting on would make the gates blocking at the GitLab
  level.
- The coverage floors were measured locally; on a root runner the six skipped tests can pull the number down, the
  margin is a few points.
