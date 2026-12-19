# Shared code standard: connection report

This repository now uses the shared code standard 1.2.0 (copied from `apolenkov/feynman`, folder
`standards/`). The TypeScript tooling lives at the repository root, so the standard is in
`standards/`.

## What was connected

| Part       | How                                                                                 |
| ---------- | ----------------------------------------------------------------------------------- |
| Files      | `standards/` copied unchanged; `npm run standards:verify` checks hashes             |
| ESLint     | `eslint.config.ts` spreads `standardEslintConfig`; project structure and a stricter |
|            | functional layer (no loops, no `let`, no mutation) stay around it                   |
| TypeScript | `tsconfig.json` extends `standards/tsconfig-base.json`                              |
| Prettier   | `prettier.config.ts` spreads `standards/prettier.json`                              |
| CSpell     | `cspell.json` imports `standards/cspell.json`                                       |
| jscpd      | `npm run copies` uses `--config standards/jscpd.json`                               |
| Scripts    | every script from `checks.json` exists; `format` checks, `format:write` writes      |
| Chain      | `npm test` starts with `standards:verify`; `npm run check` reaches every script     |
| Hooks      | new `.githooks/pre-commit` calls `format`, `lint`, `typecheck`, `ls-lint`, `spell`  |
|            | by name; `.githooks/pre-push` still scans for secrets and runs `npm run check`      |
| Tests      | `tests/repository/standard.test.ts` checks the hashes, the scripts and both hooks   |

`npm run check` keeps its exact command, which `meta.test.ts` pins: `format:check` now calls
`npm run format`, and `lint` calls `npm run ls-lint`, so the chain reaches each standard script by
name. The local ESLint rules that repeated the standard (test syntax, complexity, naming, security)
were removed; `functional/no-loop-statements`, `functional/no-let` without the in-function allowance
and `functional/immutable-data` are stricter than the standard and stay for the repository's own
code. The project structure rule now lists `standards/`, `standards.local.json` and this report.

## What was fixed

| Check                          | Before | After |
| ------------------------------ | ------ | ----- |
| ESLint errors, old config      | 0      | 0     |
| ESLint errors, shared standard | 8      | 0     |
| ESLint warnings                | 0      | 0     |

- 7 were `project-structure/folder-structure` on the JSON and Markdown files of the new
  `standards/` folder: the folder rule now allows its kebab-case `.ts` and `.json` files and its
  `README.md`.
- 1 was `sonarjs/no-clear-text-protocols` on the plain-HTTP sample in `config.test.ts`. That test
  checks that a plain-HTTP address is rejected, so the rule cannot apply to this one file; it is
  turned off there only, with a reason in `standards.local.json`.

The test run keeps every existing test: 115 before (114 passing, 1 skipped with a visible reason
because the pristine template has no personal planning import), 119 after with the 4 new standard
tests (118 passing, the same 1 skipped).

## Not applicable

Two entries in `standards.local.json`:

- **`sonarjs/no-clear-text-protocols` in `tests/repository/config.test.ts`:** the test passes a
  plain-HTTP address on purpose to check that `isCredentialFreeHttpsUrl` rejects it.
- **pre-push hook calls:** `.githooks/pre-push` runs `npm run check`, which calls every pre-push
  script of `checks.json` by name, instead of listing them in the hook. The existing
  `pre-push.test.ts` pins the hook's output to `secrets:scan` followed by `check`, and tests stay
  unchanged. `standard.test.ts` checks that `npm run check` reaches every pre-push script.

## Commands and results

Run at the repository root with Node 26:

| Command                                   | Result                                            |
| ----------------------------------------- | ------------------------------------------------- |
| `npm ci --ignore-scripts`                 | installed, no new dependencies                    |
| `npm run typecheck`                       | 0 errors                                          |
| `npm run lint`                            | 0 errors, 0 warnings; ls-lint and folder count ok |
| `npm run format`                          | all files formatted                               |
| `npm run spell`                           | 0 issues                                          |
| `npm run layers`                          | no dependency violations                          |
| `npm run ls-lint`                         | passed                                            |
| `npm run unused`                          | nothing unused                                    |
| `npm run copies`                          | 0 clones                                          |
| `npm run standards:verify`                | `standards 1.2.0 e6dd9032… ok`                    |
| `sh .githooks/pre-commit`                 | passed                                            |
| `npm run check`                           | passed: 118 of 119 tests, 1 skipped with a reason |
| `npm run secrets:scan` (part of pre-push) | not run here: gitleaks is not installed           |
