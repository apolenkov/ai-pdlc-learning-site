# Shared film files

No two tracked files under `video/` have identical contents. Each shared file lives once in
`video/_shared`. Run `npm run video:prepare` to build generated files and place copies in
`video/<film>/film/`. The copies are in `.gitignore`. Do not commit them.

## Sources and destinations

| Files                                                                                                                                                                                | Source                                                                | Destination                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Tools in `film/tools/*`                                                                                                                                                              | `video/_shared/tools/<topic>/`                                        | `film-files.json` maps each basename directly into `film/tools`. Entries in `EXCEPT` (`sync.ts`) retain their film-specific versions. |
| `film/kit/*` support files: `README.md`, `components-cards.md`, `components-frame.md`, `components.css`, `long.css`, `long.js`, `people.js`, `sketch.css`, `sketch.js`, `tokens.css` | `video/_shared/kit/`                                                  | As listed in `film-files.json` except for variants in `EXCEPT`                                                                        |
| Subtitle dictionaries                                                                                                                                                                | `video/_shared/terms.json`, `video/_shared/terms/*.json`              | `terms-films.json` selects the source for `film/terms.json`                                                                           |
| Sketches                                                                                                                                                                             | `video/_shared/sketches/`                                             | `sketch-sets.json` selects files for `film/assets/sketches/`                                                                          |
| Fonts                                                                                                                                                                                | `video/_shared/assets/fonts/`                                         | `film/assets/fonts/`                                                                                                                  |
| GSAP                                                                                                                                                                                 | npm package `gsap` (`node_modules/gsap/dist/gsap.min.js`)             | `film/assets/gsap.min.js`                                                                                                             |
| `hyperframes.json`, `AGENTS.md`, `CLAUDE.md`                                                                                                                                         | `video/_shared/film/hyperframes.json`, `video/_shared/film/AGENTS.md` | `hyperframes.json` for all films, `AGENTS.md` and `CLAUDE.md` for `block-*` films                                                     |
| Long scene alignments                                                                                                                                                                | Parts in `video/_shared/alignment/<film>/*.json`                      | `build-alignment.ts` joins them into `film/assets/vo/<scene>.alignment.json`                                                          |

`video/_shared/film-copies.json` maps each source to destinations for files shared by several films
or taken from the site (`../docs/pages/…`). For each film, `video/_shared/film-copies-voice.json`
maps `{ destination: source }` for `film/assets/vo/*.alignment.json`. When a block recording matches
a scene, use the scene recording. `video/_shared/film-copies.ts` distributes these copies.

`film-files.json` lists the shared tools and `kit` files each film needs. Add an entry for every
new film or shared file. Without it the film will not receive the file. `sketch-sets.json` and
`terms-films.json` select sketches and dictionaries per film.

`build-kit.ts` generates `kit/kit.js` from `kit/parts/` and film variants (`kit/variants/*.json`,
`kit/targets/lane-*.txt`, `kit/targets/films.json`). See `kit/targets/INVENTORY.md`.
`build-sketch-variants.ts` generates the shared `kit/sketches.js` from `sketch-sets.json` and
`sketches/`. Generated copies stay out of Git. The `block-dark-factory` film tracks its own `sketches.js`.

## Commands

```sh
npm run video:prepare   # build generated files and distribute copies from video/_shared
npm run video:check     # verify generated files, copies, manifests and absence of duplicates
node video/_shared/dedupe.ts --json   # list any duplicate groups in the Git index
```

`npm run video:prepare` runs `sync.ts`, `build-kit.ts`, `build-sketch-variants.ts`,
`build-alignment.ts` and `film-copies.ts`. `npm run video:check` runs each with `--check` and also
runs `dedupe.ts --check`. On its own, `sync.ts --check` checks only existing copies and requires none
on a clean clone. `dedupe.ts --check` reads `git ls-files` and fails if any two tracked files have
the same SHA-256, excluding symbolic links.

## Protecting local files

`sync.ts` records its own copies in `video/.prepared-files.json` and removes only those no longer
in the manifest. `film-copies.ts` does the same in `video/.film-copies.json` and preserves copies
modified in place (new voiceovers, rebuilt `sketches.js`). Before writing, `sync.ts` reads `git ls-files`.
It never deletes tracked files. Outside a Git clone preparation fails without deleting anything.
To keep a film-specific version, remove the destination from the manifest and `.gitignore` and add the file to Git.

## Files kept separate

- Voiceovers and recordings in `film/assets/vo*` belong to individual films. They live in release
  `media-v1`. Only `*.alignment.json` and `sources-manifest.json` remain in the tree.
- Tests verify `film/kit/kit.js` and `film/kit/sketches.js` generated from shared sources. Keep generating each variant.
- Film metadata (`meta.json`, `package.json`, `pilot-en/scenes.json`, etc.) configures each HyperFrames project.
- `EXCEPT` in `sync.ts` and the entries in `film-copies*.json` describe deliberate film variants.
