# Shared code standard: connection report

This repository now uses the shared code standard 1.2.0 (copied from `apolenkov/feynman`, folder
`standards/`). The TypeScript tooling lives in `scripts/`, so the standard is in `scripts/standards/`.

## What was connected

| Part       | How                                                                             |
| ---------- | ------------------------------------------------------------------------------- |
| Files      | `scripts/standards/` copied unchanged; `npm run standards:verify` checks hashes |
| ESLint     | `scripts/eslint.config.ts` imports `standardEslintConfig`                       |
| TypeScript | `scripts/tsconfig.json` extends `standards/tsconfig-base.json`                  |
| Prettier   | `scripts/prettier.config.ts` spreads `standards/prettier.json`                  |
| CSpell     | `scripts/cspell.json` imports `standards/cspell.json`                           |
| jscpd      | `npm run copies` uses `--config standards/jscpd.json`                           |
| Scripts    | every script from `checks.json` exists; `npm test` also runs `standards:verify` |

## What was fixed

| Check                          | Before | After |
| ------------------------------ | ------ | ----- |
| ESLint errors, old config      | 0      | 0     |
| ESLint errors, shared standard | 14     | 0     |
| ESLint warnings                | 0      | 0     |

All 14 were `@typescript-eslint/no-floating-promises` on top-level `describe` calls in
`check-example.test.ts`: the standard treats only `test` from `node:test` as safe. Each top-level
`describe` is now awaited. The test run is unchanged: 14 suites, 23 tests, all passing, none skipped.

## Not applicable

One entry in `scripts/standards.local.json`:

- **Git hooks (pre-commit, pre-push):** this is a course repository. Learners commit and push
  Markdown edits from their own forks, so hooks that need Node and npm in their clones would block the
  exercise. `npm run check` and the check workflow run every script from `checks.json` instead.

## Commands and results

Run in `scripts/` with Node 26:

| Command                               | Result                                        |
| ------------------------------------- | --------------------------------------------- |
| `npm ci --ignore-scripts`             | installed, no new dependencies                |
| `npm run typecheck`                   | 0 errors                                      |
| `npm run lint`                        | 0 errors, 0 warnings                          |
| `npm run format`, `npm run format:md` | all files formatted                           |
| `npm run spell`                       | 0 issues                                      |
| `npm run layers`                      | no dependency violations                      |
| `npm run ls-lint`                     | passed                                        |
| `npm run unused`                      | nothing unused                                |
| `npm run copies`                      | 0 clones                                      |
| `npm run standards:verify`            | `standards 1.2.0 e6dd9032… ok`                |
| `npm run check`                       | passed: 23 of 23 tests, 9 of 9 example checks |
