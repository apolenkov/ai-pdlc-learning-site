# AGENTS.md

The repository holds the sources of the "Analysis Learning Route" course, for people and for AI agents. Send
changes as pull requests.

## Boundaries

- Add only course learning material: guides, examples, the starting kits of the practice steps (`stages/`), media
  and the analyst standard. [Repository boundaries](docs/BOUNDARIES.md).
- Do not add passwords, tokens, keys, personal data of employees, internal exports or team maps, corporate skills,
  or material from private projects.
- Use invented names in examples only. Cover real addresses and credentials in screenshots.
- The owner decides the license. Do not add or change a license.
- The commits of the `stages/` folders come unchanged from their old repositories, and the guides link to their
  hashes: do not rewrite their history, squash or rebase a merge. Edit a kit with ordinary commits on top.
- Do not edit `dist/` by hand and do not commit it. Do not commit mp4 files or renders.

## Working in the repository

[Structure and sources, commands, worktrees and OpenSpec skills](docs/REPO-GUIDE.md).

Keep requirements and scenarios in OpenSpec (`openspec/`); keep the goal and state of the work in your own task
tracker, with a link to the change.

As you work, run `npm test` and `npm run typecheck`; before a pull request run the full `npm run check:full`. If a
file listed in `mutate` of any `stryker*.json`, its tests or the `stryker*.json` itself changed, `npm run
check:mutation` is required before the pull request too (the rule is in [CONTRIBUTING.md](CONTRIBUTING.md)). Do not
bypass Git hooks (`lefthook`).

## Rules for changes

- Use Conventional Commits with the scopes `course`, `guides`, `examples`, `standards`, `skills`, `site`,
  `scripts`, `docs`, `review`, `licensing`, `repo`, `ci`, `deps`.
- Check dependencies, Node, npm and CI images against the registry on the date of the change, and use the latest
  stable versions.
- Replace a `*.png` screenshot together with its `*-600.webp` and `*-1200.webp`. For a hidden screenshot leave a
  stub file. Large images live in a release, not in Git: the replacement order is in
  [REPO-GUIDE](docs/REPO-GUIDE.md) (`scripts/video/release/media-images.json`).
- One file in one pull request is changed by one author. Coordinate parallel changes to a file in the discussion.
- Check every site change at 1440, 1024 and 390 px. Look at the whole frame, including the mobile menu and the
  route bar. A visible defect (a crop, an overlap, an unreadable contrast) blocks acceptance, at 390 px too.
- Follow [the course and standard style rules](docs/COURSE-RULES.md). Show the interface and the terminal in
  pairs. Write terms in Latin script, without step codes and without the word "marks". The team name is
  "AI PDLC Process Development Team". See the [language rule](CONTRIBUTING.md#language) and the
  [Russian wording checks](scripts/guides/rules/course-rules.test.ts). `npm test` checks the wording on every page.

The course sources are [on GitHub](https://github.com/apolenkov/ai-pdlc-learning-site). The workflow
`.github/workflows/pages.yml` builds the site and publishes it [on GitHub Pages](https://apolenkov.github.io/ai-pdlc-learning-site/).
Only the bug and vulnerability scan (`.github/workflows/codeql.yml`) starts by itself, once a week; every
other workflow runs by manual dispatch.
