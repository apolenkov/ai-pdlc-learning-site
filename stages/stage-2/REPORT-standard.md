# Shared code standard: connection report

This repository now uses the shared code standard 1.2.0 (copied from `apolenkov/feynman`, folder
`standards/`). The TypeScript tooling lives in `scripts/`, so the standard is in `scripts/standards/`.

## What was connected

| Part       | How                                                                                  |
| ---------- | ------------------------------------------------------------------------------------ |
| Files      | `scripts/standards/` copied unchanged; `npm run standards:verify` checks hashes      |
| ESLint     | `scripts/eslint.config.ts` imports `standardEslintConfig`                            |
| TypeScript | `scripts/tsconfig.json` extends `standards/tsconfig-base.json`                       |
| Prettier   | `scripts/prettier.config.ts` spreads `standards/prettier.json`                       |
| CSpell     | `scripts/cspell.json` imports `standards/cspell.json`                                |
| jscpd      | `npm run copies` uses `--config standards/jscpd.json`                                |
| Scripts    | every script from `checks.json` exists; new `ls-lint` script, called from `lint`     |
| Chain      | `npm test` (and `npm run check`) starts with `standards:verify`; docs mention it too |

ESLint keeps two repository layers after the standard, both stricter or unrelated:

- `functional/no-loop-statements`, `functional/no-let` (also inside functions) and
  `functional/immutable-data` for the repository's own code; the copied `standards/` folder stays
  unchanged, so this layer ignores it.
- `project-structure/folder-structure`: the fixed folder tree, now with `standards/`.

Local rules that repeated the standard were removed, and so were two weaker ones: `describe` as a
safe floating promise and the old test-syntax selectors (the standard's `test-syntax.ts` replaces
them). The tsconfig keeps only `skipLibCheck` (with its reason) and `types`.

## What was fixed

| Check                          | Before | After |
| ------------------------------ | ------ | ----- |
| ESLint errors, old config      | 0      | 0     |
| ESLint errors, shared standard | 13     | 0     |
| ESLint warnings                | 0      | 0     |

All 13 were `@typescript-eslint/no-floating-promises` on top-level `describe` calls in
`check.test.ts`: the standard treats only `test` from `node:test` as safe. Each top-level `describe`
is now awaited. The test run is unchanged: 13 suites, 30 tests, all passing, none skipped, and the
same coverage (lines 92.90 %, branches 91.13 %, functions 90.58 %).

## Not applicable

One entry in `scripts/standards.local.json`:

- **Git hooks (pre-commit, pre-push):** this is a course repository. Learners commit and push
  Markdown edits from their own forks and must not add Node.js or npm tools in steps 1 and 2, so hooks
  that need them would block the exercise. `npm run check` and the check workflow run every script
  from `checks.json` instead.

## Commands and results

Run in `scripts/` with Node 26:

| Command                                        | Result                                      |
| ---------------------------------------------- | ------------------------------------------- |
| `npm ci --ignore-scripts --no-audit --no-fund` | installed, no new dependencies              |
| `npm run standards:verify`                     | `standards 1.2.0 e6dd9032… ok`              |
| `npm run typecheck`                            | 0 errors                                    |
| `npm run lint`                                 | 0 errors, 0 warnings; Markdown 0 issues     |
| `npm run ls-lint`                              | passed                                      |
| `npm run format`, `npm run format:check`       | all files formatted                         |
| `npm run spell`                                | 0 issues                                    |
| `npm run layers`                               | no dependency violations                    |
| `npm run unused`                               | nothing unused                              |
| `npm run copies`                               | 0 clones in 13 files                        |
| `npm run test:unit`                            | 30 of 30 tests passed, coverage limits kept |
| `npm run test:content`                         | all 9 checks passed                         |
| `npm run check`                                | passed                                      |
