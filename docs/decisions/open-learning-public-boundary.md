# All learning material is open, team material stays in the private repository

- Status: accepted by the owner, 10.10.2026
- Context: `docs/BOUNDARIES.md`

## Context

The course, guides, examples and media used to live in a closed team repository, together with password-protected
team pages, corporate skills, internal data and maps. Learning must be reachable without a password and without
access to internal data, and the closed repository must stay the single place for team material.

## Decision

- All learning material (course, guides, KBA, examples, media, the analyst standard) lives in this repository and
  is published openly.
- Password-protected team pages, corporate skills, Jira/Confluence exports, team maps and keys stay in the closed
  repository.
- Reference pages whose generator stays in the closed repository arrive here ready-made through
  `npm run learning:export` with a `GENERATED` marker. The 2026-11-24 record replaces this point:
  [help pages are built in the course](help-reference-in-course.md).
- The site is static: no backend, database or runtime checks are needed; checking the built artifact is enough.

## Consequences

- Any change that adds passwords, tokens, personal data or material of the closed repository breaks the boundary;
  `AGENTS.md`, `.gitignore`, the secret scanner (gitleaks) and the check of the built output for forbidden data
  catch it.
- Generated pages cannot be edited by hand. The source of truth is now the course generator, see the
  [2026-11-24 decision](help-reference-in-course.md).
- Screenshots with real names and ids are replaced with stubs until they are reshot on learning data.
- Maintaining two repositories costs more than one, but the publication boundary is then checked and does not
  depend on the authors' discipline.
