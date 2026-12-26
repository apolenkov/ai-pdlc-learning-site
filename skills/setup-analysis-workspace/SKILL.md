---
name: setup-analysis-workspace
description: "Set up and verify the prepared analysis training environment from the metarepository. Use only when the user explicitly invokes $setup-analysis-workspace."
---

# Set up the analysis workspace

Use the metarepository's own setup contract to create a synthetic training environment. Treat its `package.json`, lockfiles and commands as the sole source of truth.

## Procedure

1. Locate the root of the selected metarepository and read the applicable `AGENTS.md`, `README.md`, `package.json` and lockfiles.
2. Confirm that the user selected a training repository or explicitly authorized the repository. Stop if you need keys, live corporate data, an unknown URL or an unpinned version.
3. Look for the `setup` script in `package.json`. If absent, report "This template does not support automatic setup. Follow the manual instructions in the README."
4. Check `git status --porcelain=v1 --untracked-files=all`. If there are any changes, stop before `npm ci`. Use a clean copy or ask the template owner to save their work.
5. Run `npm ci`, then run `npm run setup` twice. Do not copy commands from `setup` into this skill.
6. Check Git status again. Any new entry indicates a setup error.
7. Report the results of `preflight`, `setup` and `verify`, the pinned service SHA and the next command from the README. Do not start a long-running server automatically.

## Stop safely

- On the first error, stop running commands and quote the last meaningful error line.
- Never ask for or display secrets. Never add `.env`, tokens or keys to project files.
- Never change URLs, SHAs or lockfiles to make setup pass.
- Do not commit, push, publish or write to external systems.

## Completion criteria

- Both runs of `npm run setup` returned PASS.
- The metarepository commands verified the pinned URLs and SHAs.
- Git status remains clean after setup.
- The user has one command to start the training service manually.
