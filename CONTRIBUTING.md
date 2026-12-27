# Contributing

Changes come in as pull requests. Anyone can send one.

## Language

Write contributor documentation, skills, GitHub files, code comments and identifiers in English, reserving Russian and Hebrew for lesson content, translations (including `README.ru.md`), video tracks and test samples.

The course text is written in
English. Russian and Hebrew come from phrase dictionaries in `data/i18n/ru` and `data/i18n/he`, keyed by the
English phrase: when you change English text, change the key and check the translation in both, or `npm test`
reports an untranslated phrase. Where one English phrase has several Russian texts, the key names the place:
`Problem and outcome ⟵ text before it`. A Hebrew key can name the place only for text of the built page: text that the
browser draws, such as the lesson body, is looked up by the phrase alone. Russian text in a page source fails `npm test` too, except the places listed in
`scripts/i18n/source-text/english-source.test.ts`. Some pages and examples are files of their own: `intent.md` is English,
`intent.ru.md` is Russian, `intent.he.md` is Hebrew; change all of them. In a Russian file link to the Russian version
of another file (`other.ru.md`); `npm test` checks it. A test that reads the Russian course starts with
`import '…/i18n/edition/russian.ts'`; run one such test with
`node --import ./scripts/i18n/edition/register.ts --test <file>`. The Russian
steps are in [README.ru.md](README.ru.md#contributing).

## Steps

1. Fork the project and branch from `main` (`course/<what-you-change>`).
2. Clone your fork and open its root. Set up Node.js 26.12.0 from `.nvmrc` and npm 12.2.0 from `packageManager`, then `npm ci`. What else the tests and hooks need is in the table below.
3. Change the sources (`docs/pages/sdlc-development/`, its layout is in the [folder map](docs/REPO-GUIDE.md#folder-map)).
4. Check: install the prerequisites in the table below, then `npm run video:fetch`, `npm test`, `npm run typecheck`, `npm run build:site`, and `npm run preview` to open the pages you changed. Stop the foreground preview with Ctrl+C before running more commands in that terminal. Before sending the pull request run the full check on your Mac: `npm run check:full` — it runs the named parts from `.full-parts.json`
   in two lanes, with a target of 10 minutes per part (not a timeout), and one part alone runs with `npm run check:full:<part>`. The `coverage` part needs `tests-1`, `tests-2` and `tests-3` run first on the same commit with a clean tree. When a file listed in `mutate` of any `stryker*.json`, its tests or the `stryker*.json` itself changed, `npm run check:mutation` is required before the pull request too. When every task of a change in `openspec/changes/` is ticked, archive it with `npx openspec archive <name> --yes`; `npm test` fails until you do. A new capability arrives with a placeholder Purpose: replace it in `openspec/specs/<name>/spec.md`, or `npm run spec:check` fails.
5. Commit with Conventional Commits, for example `docs(guides): add result check to stage 2`.
   The `lefthook` hooks check secrets, lint, format and types when you commit, the message with commitlint, and run the tests
   before a push; do not bypass them.
   The `corp-guard` hook compares changes with the maintainer's stop list, which is not in the repository.
   It cannot read archives and Office files, so it stops a new one until the maintainer has read it and added its
   blob id to `~/.config/customdev-learning/guard-allow.tsv`.
   The pre-push source check also reads the maintainer's private internal-name fingerprints
   (`~/.config/customdev-learning/internal-names.sha256`, or the file named in `CORP_GUARD_FINGERPRINTS`).
   Without them, set `export CORP_GUARD_STOPLIST=none`: the hook says it was skipped, the site check says
   internal names were not checked, and the maintainer checks the change instead.
6. Open a pull request to `main`. Say what changed, which page to look at and how you checked it.

## What the machine needs

| For                                    | What you need                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build and view the site                | Node.js from `.nvmrc`, `npm ci`, then `npm run build:site` and `npm run preview`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `npm test`                             | Google Chrome or Chromium: pages are checked in a headless browser (`puppeteer-core`, no browser is downloaded). Set `CHROME_PATH` for a browser in a non-standard place. Before the tests, download the guide videos with `npm run video:fetch`: without them the page width tests fail. Also `ffmpeg` and `ffprobe` for the audio tests, Python 3 for the hook tests, and `gitleaks` for the hook tests. The page width tests at 320 and 390 px measure text in Inter, the first font of the site's stack (package `fonts-inter` on Linux); on macOS without Inter they measure SF Pro              |
| Commit (`lefthook` hooks)              | Node.js for the TypeScript `corp-guard`, Python 3 for its standard-library `re` adapter and [gitleaks](https://github.com/gitleaks/gitleaks)                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Rebuild the landing overview v6 source | Python 3 with Pillow (`PIL`) for the JPEG crop; Pillow preserves the source JPEG quantization tables and subsampling                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Push (pre-push hook)                   | [gitleaks](https://github.com/gitleaks/gitleaks). The hook prepares the film files, then runs the fast tests, the key check of the history and of every tracked file, the source checks and the linter side by side: about a minute. It refuses the push while the checkout differs from the outgoing commit, and untracked files count: commit them, ignore them or move them out. On a Mac with Chrome or Chromium, ffmpeg, Python 3 and gitleaks, run `npm run check:full` on the finished batch for coverage, site build, publication checks and artifact scanning; the three Stryker mutations run apart with `npm run check:mutation`, required by step 4 when a mutated file, its tests or a `stryker*.json` itself changed. |

All GitHub Actions workflows support manual dispatch (`workflow_dispatch`); none starts on a
pull request or a push. Only the bug and vulnerability scan also runs automatically, once a week
([codeql](.github/workflows/codeql.yml)). The source checks are repeated by the manual [checks](.github/workflows/checks.yml)
workflow, where commitlint receives the explicit `from`–`to` range from two required inputs; the heavy
`mutation` job also runs only there. The folders under `stages/` were repositories of their own: each keeps its
own checks, run by the `stages` part of `npm run check:full` and by the manual [stages workflow](.github/workflows/stages.yml). It is disabled
on GitHub: enable it first, for example `gh workflow enable stages.yml`.
Only the local hooks run the `corp-guard` check and read the internal-name fingerprints.
The [pages](.github/workflows/pages.yml) workflow is manual dispatch too: run it from the Actions tab
(workflow `pages`, Run workflow) on `main` to build and publish the site, or on another branch to build and
check without publishing. The merge does not require the status of its job `build`.

## What is accepted

- Fixes to texts, steps, examples and mistakes in the guides; new learning material on the course topic.
- Fixes to the build and the checks.

## What is not accepted

- Passwords, tokens, personal data, internal exports, material from private projects (see [docs/BOUNDARIES.md](docs/BOUNDARIES.md)).
- Task numbers of a private tracker and paths of your machine: say what the work was about instead. `npm test` names the file.
- Screenshots with real names, accounts and session URLs.
- Changes to the license or the authorship terms: the maintainer decides them.
