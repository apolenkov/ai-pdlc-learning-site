# Course texts are edited only in the open repository

- Status: accepted 10.12.2026

## Context

The course is open, and its site is published from this repository. Part of the build material is closed, so the
course texts reach that build as a mirror, not as a second hand-edited copy.

## Decision

- Course texts are edited only in this repository. The set covers:
  - `docs/pages/sdlc-development/guides/content/`;
  - `docs/pages/sdlc-development/guides/metarepository.md` and
    `docs/pages/sdlc-development/guides/metarepository/`;
  - `docs/pages/sdlc-development/guides/guide-stages.ts`;
  - `scripts/learner-guide-types.ts`;
  - `standards/sdlc-analysis-standard/templates/`.
- The closed build keeps a mirror of exactly these paths. The copies in the build are not edited by hand: they
  are updated from this repository.
- The site is published only from the `main` branch of this repository.
- Layout, styles and the build stay each repository's own: the set above covers the texts, their shared type and
  the merge request template, not the site.

## Consequences

- A text change starts here.
- The copy in the build must match this repository at one commit. The composition of the copy is the path list
  above.
- The build may keep a manifest: it names the commit, the file count and the tree hash. The hash is recomputed
  from a clone of this repository at the same commit.
