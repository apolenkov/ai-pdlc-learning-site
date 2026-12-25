# The reference pages are built in the course

- Status: accepted by the owner, 24.11.2026
- Context: [OpenSpec change `help-reference-in-course`](https://github.com/apolenkov/ai-pdlc-learning-site/blob/c1c7391/openspec/changes/archive/2026-11-24-help-reference-in-course/proposal.md)

## Context

Roles and glossary were built in the closed team repository and copied into the course. When that repository went
to the archive, there was no place left to edit the generator. The owner asked: "why is this not in ai-pdlc
learning!?"

## Decision

- The role and glossary data, the page templates and the builder live in `scripts/help-reference/`.
  `npm run help:build` builds both pages with the course menu.
- The intent map and `help-reference.css` are edited directly in `docs/pages/sdlc-development/`. The old map
  builder stayed in the closed repository.

## Consequences

The reference can be updated in one course pull request. After `npm run help:build` and `npm run site-nav:update`
a test compares roles and glossary with the files in the repository byte for byte.
