# Stage 3: shared code and test standard

## Integration

- Copied `standards/` byte for byte at version 1.2.0. Its hash verifier is part of the project gate.
- ESLint imports `standardEslintConfig`. The existing folder, immutable-data, no-loop and no-`let` rules remain. The vendored standard is checked by its own verifier rather than reformatted or linted as project source.
- The main TypeScript project extends `standards/tsconfig-base.json` and includes the tooling and tests for typed linting. A separate browser-only typecheck keeps Node globals out of the application.
- Prettier, cspell and jscpd consume the shared files. The project dictionary and the checked source scope remain. `format` only checks; `format:write` updates files.
- The pre-commit and pre-push hooks call all required npm scripts by name, in standard order. The pre-push security scan and project checks remain, and the contract test verifies the hook lists.

## Changes and counts

- Original ESLint: **0 errors, 0 warnings**; the old lint wrapper then hit an unavailable IPC socket in the `tsx` CLI. After standard integration and TypeScript project wiring: **24 errors, 0 warnings** (23 unawaited suite registrations and one oversized suite). Final: **0 errors, 0 warnings**. The Node loader now runs the same TypeScript tests without that CLI wrapper.
- Awaited suites and extracted form accessibility assertions without removing coverage. The hook tests now run their shell fixtures without skipping. The OpenSpec test checks either local files or their absence under Store-only configuration; it no longer skips the local case.
- Base tests: **67 passed, 1 skipped** of 68. Final unit tests: **68 passed, 0 failed, 0 skipped, 0 todo** of 68. No test files were removed. The application sources and OpenSpec files are unchanged; baseline and patched Vite output were byte-identical.
- **Exceptions added: 0.** No rule exceptions, disable comments or new dependencies were added.

## Verification

Executed with Node 26.13.0 and the locked dependency set.

| Command                                                                              | Result                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm ci --ignore-scripts --no-audit --no-fund --loglevel error`                      | Pass; installed the locked dependency set in the cloud checkout.                                                                                                                                                                     |
| `npm run lint` (original checkout)                                                   | ESLint passed; the wrapper hit the IPC restriction described above.                                                                                                                                                                  |
| `node --import tsx --test test/*.test.ts` (original checkout)                        | 67 passed, 1 skipped.                                                                                                                                                                                                                |
| `npm run check`                                                                      | Pass; runs format, lint, typecheck, module layers, names, unused code, duplicate detection, spelling, standard hash, unit tests, privacy scan, local and archived OpenSpec validation and the build. No warnings; duplicate rate 0%. |
| `node standards/verify-hash.ts`                                                      | Pass; version 1.2.0, digest `e6dd9032e7e03fe4f34d71f86c84c0faa741176733e901c1b7f9b678a12bb325`.                                                                                                                                      |
| `npm run build` (base and patched checkout)                                          | Both passed; a recursive byte comparison of the output found no differences.                                                                                                                                                         |
| `npm run test:e2e`                                                                   | Blocked before assertions: no system Chrome.                                                                                                                                                                                         |
| `npm run test:e2e -- --config "$TEMP_CONFIG"` (Chrome stable)                        | Chrome could not open its local socket in the cloud runtime. No browser assertion ran.                                                                                                                                               |
| `npm run test:e2e -- --config "$TEMP_CONFIG"` (Chrome Headless Shell 159.0.8154.112) | **1 passed**, no skips or warnings. The temporary config only selected the binary and kept the existing test and web server unchanged.                                                                                               |
| `git diff --check`                                                                   | Pass.                                                                                                                                                                                                                                |

The shared standard gate and browser smoke test are **green**. The separate CI jobs for repository links and full-history secret scanning were not run. No GitHub workflow was dispatched.
