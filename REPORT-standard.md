# Shared standard adoption

Base: `d56d185f6cd303bc2f61ffeacbaad83e15527eb3` (`main`).

- Copied the complete Feynman standard 1.2.0 unchanged. Its aggregate digest is
  `e6dd9032e7e03fe4f34d71f86c84c0faa741176733e901c1b7f9b678a12bb325`. Git preserves
  the exact vendor bytes independently of checkout line-ending settings.
- ESLint imports `standardEslintConfig` and still uses the repository's separate type-aware
  browser and Node projects, folder layout checks and stricter functional rules. TypeScript
  extends the shared base. Prettier, CSpell and jscpd use the shared configuration.
- All eight scripts named by the standard are present. The two Git hooks call their required
  scripts by name. The pre-push hook still runs the standalone service gate and retains its
  existing secret-scan behavior. `format` now checks; `format:write` is the explicit write command.
- Kept every existing test. Removed two conditional skip calls from the existing hook test
  definitions and let the tests exercise the hook and its named gates directly. The tests now
  require the POSIX shell used by the hooks rather than silently dropping coverage.
- Changed existing script invocations to load the same TypeScript runner through Node directly,
  avoiding the runner CLI's unnecessary IPC listener. No calculator, planning, Store pointer,
  runtime dependency or development dependency changed. No local exceptions added.

## Verification

Node 26.13.0; npm 11.21.3. ESLint count on the base: 0 errors and 0 warnings; final count:
0 errors and 0 warnings. The lint check treats any warning as a failure.

| Command                                                  | Result                                                                                                                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm ci --ignore-scripts`                                | Existing locked dependencies installed.                                                                                                                                                          |
| `npm run standards:verify`                               | Version and all file hashes passed.                                                                                                                                                              |
| `npm run lint:eslint -- --format json`                   | 0 errors, 0 warnings.                                                                                                                                                                            |
| `npm run check:code`                                     | Shared checks, unit tests, privacy checks and build passed.                                                                                                                                      |
| `npm test`                                               | 65 passed, none failed, skipped, or marked todo.                                                                                                                                                 |
| `sh .githooks/pre-commit`                                | Required pre-commit scripts passed.                                                                                                                                                              |
| `npm run test:e2e`                                       | Stock invocation could not find its installed Chrome channel in the cloud runner.                                                                                                                |
| `npm run test:e2e -- --config "$TEMP_PLAYWRIGHT_CONFIG"` | Full Chrome 159 could not start its local process socket, even on an approved retry. Official Chrome Headless Shell 159.0.8154.112 ran the same smoke test successfully: 1 passed, none skipped. |
| `git diff --check`                                       | Passed.                                                                                                                                                                                          |

The temporary Playwright config imported the repository configuration and selected the runner’s
browser executable, resolving suite and server paths back to the checkout. Neither the browser
test nor the committed Playwright config changed.

The registered product Store and optional external scan jobs are outside this standalone cloud
checkout. No Store configuration or repository settings were touched.
