# Repository guide

## Folder map

```text
docs/pages/sdlc-development/   course site sources (HTML, CSS, TypeScript), written in English
├─ guides/                     the learning route: introduction, course steps, practicum, Git and Markdown guide
│  ├─ guide-stages.ts          texts and steps of every guide (data)
│  ├─ renderer/                lesson rendering: the build writes the finished text into the HTML
│  ├─ guide-data.ts            guide page behavior in the browser: copying, diagrams, expanding blocks
│  ├─ assets/ examples/        screenshots and learning examples
│  └─ metarepository.md + metarepository/  the metarepository technical guide
├─ examples/credit-calculator.*  starting version of the learning calculator
├─ corporate-resources.html    systems and tools the course steps need
├─ harness-levels.html         harness levels and Dark Factory (from the basics to a factory)
└─ analytics-process-sdd.html  SDD and OpenSpec in seven slides
standards/sdlc-analysis-standard/  the analyst workspace standard and its checks
stages/                        learning kits of the practice steps (once separate repositories), each with its own checks
skills/setup-analysis-workspace/   learning skill for preparing the workspace
skills/course-video/           course film production rules
video/                         film sources: scenes, storyboards, captions; voice-over and mp4 outside Git
data/i18n/                     translations from English: ru/ and he/, a folder named after the page, a part-number file
scripts/                       site build, preview and checks; a test sits next to the code
├─ site/                       build: build and preview; navigation: menus and the course map;
│                              pages: single pages; layout: markup
├─ guides/                     guides: data, text rules, the step contract, styling
├─ lessons/                    step lessons: architecture, testing, release, observation
├─ help-reference/             roles and glossary
├─ maturity-content/           maturity map data
├─ video/                      captions, course films, players, release download, sound
├─ i18n/                       page translation and the language switch
├─ gates/                      checks before a commit and before a push
├─ lib/                        shared helpers and test support
└─ learner-guide-types.ts      guide types; the path is fixed, do not move it
openspec/                      requirements for this repository: accepted specs and change proposals
docs/decisions/                architecture decision records (ADR)
docs/COURSE-RULES.md           course style rules (checked by npm test)
AGENTS.md                      rules for AI agents editing the repository
dist/                          build output (never committed)
```

## Structure and sources

- Site sources: `docs/pages/sdlc-development/`. Guide texts live in `guides/guide-stages.ts`, rendering in
  `guides/renderer/`. The build (`scripts/guides/lesson-page.ts`) writes the finished lesson, the breadcrumbs and
  the route bar into the HTML of every language. Only `guides/guide-data.ts` runs in the browser: copying,
  diagrams, expanding blocks. The lesson's translation dictionary holds only the lines scripts still print
  (`scripts/i18n/page-dictionary.ts`).
- `dist/` is build output only: never edit it by hand, never commit it. `guides/metarepository.html` does not
  exist in the sources: the page is built from `guides/metarepository.md` and every part of the
  `guides/metarepository/` folder.
- The course map on `guides/intent.html` is not in the page either: between the empty `<!-- course-map:start/end -->`
  markers the build inserts the generated part `guides/intent/course-map.html` (written by
  `scripts/site/navigation/course-map/course-map.ts --write`), so the page stays under the agent-size-guard limit.
  Edit the page, leave the part alone. The map on `guides/index.html` works the same way: the part is
  `guides/index/course-map.html`.
- Large pages (`guides/index.html`, `corporate-resources.html`, `intent-maturity-map.html`,
  `analytics-process-sdd.html`) are a shell plus parts: the build replaces each `<!-- page-part: name -->` marker
  in the shell with the file `<page>/name`, without one trailing newline. Edit the shell or the part; split a part
  that has grown. Every HTML source and every part is at most 20,000 bytes (test
  `scripts/site/build/pages/page-parts.test.ts`). Tests read a whole page through `readPageSource` from
  `scripts/site/build/pages/page-parts.ts`, not the shell.
- Edit roles and terms in `scripts/help-reference/`. Then run `npm run help:build` to update `roles.html`,
  `glossary.html`, `reading.html` and their parts. The articles of the "Reading" page live in
  `scripts/help-reference/reading/reading-articles.ts`, the per-step picks in `reading-lists.ts`.
- Textbook step texts live in `guides/content/**/*.ts`: one module per step, a stage module assembles the steps.
  A module is at most 20,000 bytes (the agent-size-guard limit, test `scripts/guides/guide-content-size.test.ts`):
  move a grown step to a new module, a large figure or a long step field to a file of its own.
- The build creates the narrow view of a diagram itself from the SVG labels with `data-narrow`
  (`scripts/guides/figures/figure-flow.ts`): words are never written twice. Markup rules: `DESIGN-MEDIA.md`.
  Diagrams that still scrolled sideways on a phone were listed in `scripts/guides/figures/pending-figures/`; on
  2026-12-24 the last of them got its narrow view and the folder was removed. The test
  `scripts/guides/figures/figure-flow.test.ts` stops a new one from appearing.
- Guides styles are edited in the parts `guides/learning-enhancements/*.css`: `learning-enhancements.css` is built
  from them and does not exist in the source tree; add a new part file to
  `scripts/site/build/learning-enhancements-css.ts` and to `guideOrder` in the test
  `scripts/site/layout/styles/stylesheet-part-order.test.ts`.
- Shared navigation is defined in `scripts/site/navigation/site-navigation-contract.ts`. After a change run
  `node scripts/site/navigation/update-site-navigation.ts`.
- The build downloads and verifies the old lesson and landing MP4s but does not put them on the site: the players
  open the course films (`scripts/video/course-film/replaced-films.ts`). Old lesson posters do not go to the site
  either.
- Put a new script in the folder of its subject under `scripts/` (the list is in the [folder map](#folder-map)), the
  test next to the code. `npm test` finds `*.test.ts` in any nested folder of `scripts/`.
- The source language of the pages is English. Translations live in `data/i18n/ru/` and `data/i18n/he/`, keyed by
  the English phrase. A page's catalog is a folder named after the page path: `guides/s1-git.html` →
  `data/i18n/ru/guides/s1-git/`; a part is a two-digit file (`01.json`), and the loader reads parts by number. A
  catalog with more than 12 parts keeps its parts in sibling-number folders
  (`guides/s4-product/09-15/10.json`). Text shared by several pages lives in `shared/`; the loader
  `scripts/i18n/edition/catalogs.ts` names the catalogs of texts kept outside page folders — that is how the step
  modules of the `p2-git` lesson are read from `guides/p2-git/` too. When one English phrase has several Russian
  texts, the key names the place: `Problem and outcome ⟵ text before the phrase`. In Hebrew such a key works only
  for text of the built page: text the browser draws (the lesson body) is looked up by the phrase alone.
- File pairs: `intent.md` is English, `intent.ru.md` Russian, `intent.he.md` Hebrew; the same for `.html`, `.svg`,
  `.docx`.
- The build derives the Russian edition from the same modules: `scripts/i18n/edition/` substitutes Russian text
  while the source is read. A Russian-edition test starts with `import '…/i18n/edition/russian.ts'`; run one such
  test as `node --import ./scripts/i18n/edition/register.ts --test <file>`.
- `scripts/i18n/source-text/english-source.test.ts` lists where page sources still keep Russian text (step codes,
  commands and files of the learning repository, films).
- Films are shot in Russian: `npm run video:names` writes their titles.
- Site routes are listed in `scripts/site/build/pages/pages-route-manifest.ts`, guide resources in
  `scripts/guides/guide-content.ts`. A new page or file missing from these lists will not reach the site: the
  build and the tests check it.

- Large site and film images are listed in `scripts/video/release/media-images.json` (path, size, sha256); their
  copies live in the GitHub Release `course-images-v1`. `npm run media:fetch` places missing ones back; it runs
  itself before `video:prepare` and `build:site`. To replace an image, upload the new one to the release under the
  name `<first 12 characters of sha256>-<name>` (`gh release upload course-images-v1 <file>`) and update its line
  in the list: until you do, the download stops and the file stays untouched;
- The learning kits of the practice steps live in `stages/`: six folders, once repositories of their own, merged
  in with history (commit hashes are the old ones, and the guides link to them). Each keeps its own checks and
  rules: the root `npm test` does not run the checks inside those folders, it only reconciles with them
  (`scripts/gates/repository/stages-ci.test.ts`, `scripts/gates/quality-gates.test.ts`,
  `scripts/guides/course-sources.test.ts`); the root command `npm run test:stages` runs some of the tests inside
  the folders, and `npm run check:stages` runs the own check of every folder with its own packages in a temporary
  clone of the commit. Both belong to the `stages` part of the full check. The same checks can run on GitHub:
  `.github/workflows/stages.yml` (disabled, enable it with `gh workflow enable stages.yml`). Merge such a change the plain way (merge commit), not squash and not rebase.
  How to export a kit as a repository of its own: [stages/README.md](../stages/README.md).
- Films: sources in `video/block-*`; voice-over and mp4 live outside Git, in the GitHub Release `media-v1`
  (sha256 in `sources-manifest.json` and `video-manifest.json`). `npm run video:fetch-sources` places the voice-over
  back. Shared film files live once in `video/_shared`; before opening or building a film run
  `npm run video:prepare` (the copies are not committed), check with `npm run video:check`. Do not commit mp4,
  voice-over or renders; production rules: `skills/course-video/SKILL.md`.
- For a film with `"delivery": "hls"` in `course-film.json` the build serves one image and two audio tracks cut
  from the same MP4 pair without re-encoding (`scripts/video/course-film/course-film-hls.ts`, needs `ffmpeg`).

## Where course texts live

Course texts are edited only here:

- `docs/pages/sdlc-development/guides/content/`;
- `docs/pages/sdlc-development/guides/metarepository.md` and
  `docs/pages/sdlc-development/guides/metarepository/`;
- `docs/pages/sdlc-development/guides/guide-stages.ts`;
- `scripts/learner-guide-types.ts`;
- `standards/sdlc-analysis-standard/templates/`.

The copies of these paths in the closed build are not edited by hand: they are updated from this repository.
A copy is compared with this repository at one commit. The site is published only from this repository.
Reason and limits of the decision: [ADR 2026-12-11](decisions/single-course-source.md).

## Working copies and OpenSpec skills

- Keep working copies in `.worktrees/<branch>` inside the repository. The folder is in `.gitignore`. Do not
  create working copies in `/tmp`.
- After a merge delete the worktree and the branch. Save unfinished work in a commit.
- `openspec init --tools codex,claude --scope project` restores in a working copy the `openspec` router, the
  `openspec-*` skills in `.agents/skills/` and the links in `.claude/skills/`. Do not add them to Git.

## Commands

Use Node.js 26.12.0 from `.nvmrc` and npm 12.2.0 from `packageManager` in the repository root. Install the test prerequisites in [CONTRIBUTING.md](../CONTRIBUTING.md#what-the-machine-needs).

```sh
npm ci
npm run video:fetch
npm test
npm run typecheck
npm run build:site
npm run preview
```

The preview occupies the terminal until Ctrl+C; use another terminal for commands while it runs. The build downloads and verifies public image assets, and the tests need the downloaded films.

`npm run lang:check` checks tracked files against the [language rule](../CONTRIBUTING.md#language).
The pre-commit hook checks staged changes. The `tests-1` part checks the whole tree.

As you work, run `npm test` and `npm run typecheck`; before a pull request run the full `npm run check:full`. The
run is split into named parts (`tests-1`, `tests-2`, `tests-3`, `coverage`, `stages`, `site`, the list is in `.full-parts.json`), with a target of 10
minutes per part, not an enforced timeout; `check:full` runs them in two lanes, one part alone runs with `npm run check:full:<part>`.
The `coverage` part checks the floor over the data of the three tests parts and refuses data of another commit or of a
tree with uncommitted changes. If a file
listed in `mutate` of any `stryker*.json`, its tests or the `stryker*.json` itself changed, `npm run
check:mutation` is required too (the rule is in [CONTRIBUTING.md](../CONTRIBUTING.md)). Do not bypass Git hooks
(`lefthook`).
