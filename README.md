# ai-pdlc-learning-site

[![License: MIT](https://img.shields.io/github/license/apolenkov/ai-pdlc-learning-site)](LICENSE)
[![checks](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/checks.yml/badge.svg)](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/checks.yml)
[![pages](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/pages.yml/badge.svg)](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/pages.yml)

An open course on requirements analysis with AI agents. An analyst learns to turn a business request into
checkable requirements kept in Git, with Markdown, GitLab, spec-driven development (SDD) and OpenSpec.
One fictional product runs through the whole course: a credit calculator.

![Four frames: a vague customer request to add a Clear button; the analyst and AI ask short questions and get confirmed answers; one acceptance check for the intended change — 120,000 ₽ at 0% for 12 months gives 10,000 ₽; changing the term to 1.5 months should show an error and clear the payment to “—”; a free course with one worked example in English, Russian and Hebrew](docs/gif/overview.gif)

[Open the course in English](https://apolenkov.github.io/ai-pdlc-learning-site/) · [Russian edition](README.ru.md)
The English version is the site root; Russian and Hebrew sit beside it on every page.

## One worked example

|                         |                                                                                                                                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request                 | After invalid input the customer still sees the old payment. Add a "Clear" button, explain errors, allow the term in years. Leave the formula unchanged.                                                               |
| What the analyst writes | An Intent: the problem, the outcome, the boundaries (formula, fees and other bank systems stay out) and the answers agreed with the initiator.                                                                         |
| How it is accepted      | 120,000 ₽ at 0% for 12 months gives 10,000 ₽. Changing the term to 1.5 months removes the old payment and shows a message by the field. Reset restores the initial values. Two years and 24 months give the same term. |

Read it in full: [request and answers](docs/pages/sdlc-development/guides/examples/credit-calculator-intents/request-and-answers.md) → [worked Intent](docs/pages/sdlc-development/guides/examples/credit-calculator-intents/intents/clear-calculation-result.md).
The public calculator is intentionally the original version: invalid input leaves the previous result visible, and errors are generic. The worked Intent describes the target behavior; later stage exercises implement and check it.

## Try it

Use Node.js 26.12.0 (the version in `.nvmrc`) and npm 12.2.0 (the version in `packageManager` in `package.json`).
Check `node --version` and `npm --version` before installing.

```sh
git clone https://github.com/apolenkov/ai-pdlc-learning-site.git
cd ai-pdlc-learning-site
npm ci
npm run build:site
npm run preview
```

The build writes the site to `dist/site`. Open <http://127.0.0.1:4177/ai-pdlc-learning-site/> in your browser.
The preview occupies the terminal until you stop it with Ctrl+C. Run other commands in a second terminal or stop it first.
The build fetches the public course images from the [course-images-v1 release](https://github.com/apolenkov/ai-pdlc-learning-site/releases/tag/course-images-v1) (53 images, about 10.3 MB), checking each size and SHA-256. It needs access to GitHub release assets. Without a local mp4 the build hides the player, so a preview without films is possible.

To test the course, first install Chrome or Chromium, ffmpeg/ffprobe, Python 3, Gitleaks and Inter on Linux (see [CONTRIBUTING.md](CONTRIBUTING.md#what-the-machine-needs)); the page-width tests require the films from the [media-v1 release](https://github.com/apolenkov/ai-pdlc-learning-site/releases/tag/media-v1).
`npm run video:fetch` downloads and verifies the films.

```sh
npm run video:fetch
npm test
npm run typecheck
```

## See your change

```sh
git switch <your branch>
npm ci
npm run build:site
npm run preview
```

Open <http://127.0.0.1:4177/ai-pdlc-learning-site/>. Stop with `Ctrl+C`. If your change is not visible, reload without the cache (`Cmd+Shift+R` / `Ctrl+Shift+R`).

## How it is built

```text
docs/pages/sdlc-development/     HTML, CSS and TypeScript of the course, written in English
        │
        │  npm run build:site    TypeScript run directly by Node, no site framework
        ▼
dist/site/                       English (root), /ru/ and /he/ pages; Russian and Hebrew come from
        │                        phrase dictionaries in data/i18n/; films are pinned by SHA-256
        │                        to the media-v1 release
        ▼
npm run check:full ──► pages.yml (manual, main only) ──► GitHub Pages
```

![From a customer request to checkable requirements in Git and OpenSpec](https://github.com/apolenkov/ai-pdlc-learning-site/releases/download/media-v1/10a590283fa6-demo.gif)

<sub>The demo shows the Russian pages. The course is also in English and Hebrew.</sub>

## Quality gates

Run the full check on your Mac with `npm run check:full` before sending a pull request. It runs the
named parts listed in `.full-parts.json` in two lanes, with a target of 10 minutes per part (not a timeout); one part alone
runs with `npm run check:full:<part>` (`tests-1`, `tests-2`, `tests-3`, `coverage`, `stages`, `site`). The `coverage`
part checks the floor over the data of the three tests parts of the same commit. If a file
listed in `mutate` of any `stryker*.json`, its tests or the `stryker*.json` itself changed,
`npm run check:mutation` is required too ([CONTRIBUTING.md](CONTRIBUTING.md)). Only the bug and vulnerability
scan starts by itself, once a week
([codeql](.github/workflows/codeql.yml)); every other workflow runs by manual dispatch.

| Check                                                                                                                            | Local hooks                | `npm run check:full`       | `pages.yml` (manual)                     |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------- | ---------------------------------------- |
| ESLint, Prettier, TypeScript (strict)                                                                                            | yes                        | —                          | —                                        |
| Module boundaries (dependency-cruiser)                                                                                           | yes                        | —                          | —                                        |
| OpenSpec specs (`npm run spec:check`)                                                                                            | yes                        | —                          | —                                        |
| 1,100+ tests (build, calculator, hooks, text and layout of the pages in headless Chrome); coverage floor 85% lines, 88% branches | fast tests only            | `tests-*`, `coverage`      | publication checks                       |
| Secrets in staged changes, history and tree (gitleaks), `npm audit` (high)                                                       | yes                        | gitleaks on the built site | gitleaks on the built site               |
| Commit messages (commitlint, Conventional Commits)                                                                               | yes (commit-msg, pre-push) | —                          | — (`checks` workflow, explicit range)    |
| Mutation testing (Stryker): calculator, build output guard, course map                                                           | no                         | no (`check:mutation`)      | no                                       |
| Built site: no outside requests, no build marker or other owner route                                                            | source names only          | yes                        | yes (internal-name fingerprints skipped) |
| Films on the built pages match their manifests and captions                                                                      | no                         | no                         | yes                                      |

The [checks](.github/workflows/checks.yml) workflow is manual dispatch only (`workflow_dispatch`); it
does not start on a pull request, push or schedule. Its commit message step checks the explicit
`from`–`to` range given by the two required inputs; the script also skips the imported stage history
(`scripts/gates/repository/imported-history.json`). The heavy `mutation` job runs only when this workflow is
dispatched. The corp-guard stop list and the internal-name fingerprints are private and checked
only by the local hooks.

The [CodeQL](.github/workflows/codeql.yml) workflow finds bugs and vulnerabilities: it starts by itself
once a week and can also run by hand. The `stages` workflow is disabled on GitHub: enable it before you
run it, for example `gh workflow enable stages.yml`.

The [pages](.github/workflows/pages.yml) workflow is manual dispatch only. Run it from the repository
Actions tab (workflow `pages`, Run workflow): on `main` it builds the site with films and publishes it;
on another branch it builds and checks without publishing. The merge does not require its `build`
status. The workflow downloads the films, builds the site and compares the published files
with their manifests and captions.

## Send a change

1. Fork the project on GitHub and branch from `main` (`course/<what-you-change>`).
2. Course texts are edited in English in `docs/pages/sdlc-development/`. Russian and Hebrew come from `data/i18n/`
   and the `*.ru.*` and `*.he.*` files; change them together with the English phrase. Never commit `dist/`.
3. Run `npm run video:fetch`, `npm test` and `npm run typecheck`, build the site and look at the pages you changed. Before the pull
   request run `npm run check:full`, and `npm run check:mutation` when a mutated file, its tests or a
   `stryker*.json` itself changed ([CONTRIBUTING.md](CONTRIBUTING.md)).
4. Write commit messages in Conventional Commits, for example `docs(guides): add result check to stage 2`.
5. Open a pull request to `main`. Rules for AI coding agents: [AGENTS.md](AGENTS.md).

Spotted a mistake? Open an issue and name the page and the step. What to check on every page:
[docs/review/CHECKLIST.md](docs/review/CHECKLIST.md).

Roles and glossary pages are generated: edit `scripts/help-reference/`, then run `npm run help:build` and
`npm run site-nav:update`. Edit the intent map directly in `docs/pages/sdlc-development/intent-maturity-map.html`.

## How this project was made

Records marked as accepted by the owner of the repository include:
[all learning material is open](docs/decisions/open-learning-public-boundary.md),
[the course teaches when to call in an architect](docs/decisions/architect-review-by-signal.md),
[help pages are built here](docs/decisions/help-reference-in-course.md).
Coding agents write code and documents with the author: at `1515650`
(2026-12-08), 52 of 86 commits carry a Claude co-author trailer. A trailer shows
participation, not a share of the code.
All 46 pull requests merged since this GitHub repository was created on
2026-11-23, up to that commit, were merged from the author's account.
More: [how it was made](docs/how-it-was-made.md).

## What else is here

- `openspec/`: requirements for this repository, as accepted specs and change proposals. The course teaches this method, and the repository follows it. The change folders are working records, kept in `openspec/changes/archive/` when the work is done.
- `docs/decisions/`: architecture decision records, with an English index.
- Some files keep the name of the private team repository where the course lived before it was published; the reading-progress keys in localStorage use that prefix so learners keep their progress. The build has a second navigation mode for a course nested in another site's catalog (`COURSE_NAV=nested`).
- `AGENTS.md` and `skills/`: instructions and skills for the AI coding agents that the course shows at work.
- `standards/sdlc-analysis-standard/`: the analyst workspace standard and its checks.
- `stages/`: the starting kits of the practice steps, six folders that were repositories of their own. Their commits are kept unchanged, and each folder keeps its own checks ([stages workflow](.github/workflows/stages.yml), disabled on GitHub: enable it first with `gh workflow enable stages.yml`). To work in one kit as a repository, export it with `git subtree split`, as [stages/README.md](stages/README.md) describes; do not fork this whole repository for it.
- `video/`: sources of the course films, frozen with the published films; [video/README.md](video/README.md) lists every film folder, whether it is published and where its media live. Their briefs and notes are the agents' working files. The mp4 files and voice-over are in the [media-v1 release](https://github.com/apolenkov/ai-pdlc-learning-site/releases/tag/media-v1).

MIT [license](LICENSE). Third-party code keeps its own license: GSAP is named with its license text in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); the fonts and icons in `video/` have their license files beside them; see [docs/BOUNDARIES.md](docs/BOUNDARIES.md).
How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md).
See the [security policy](SECURITY.md) to report a vulnerability and the [changelog](CHANGELOG.md) for release notes.
