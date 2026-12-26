# kit.js shared source and build

`kit.js` supplies Studio components for HyperFrames. It spans ~48 KB, 812 lines and about 17 sections
(tokens, DOM, icons, alignment timing, scene, header, subtitles, Markdown, editor, key cards, screen
recordings, goal cards, hints, path tiles and Git graph). The 30 copies in `video/<film>/film/kit/kit.js`
diverged before the generator existed. They now share a source with variants. See `kit/targets/INVENTORY.md`.

## Layout

```
video/_shared/
  build-kit.ts          build and check generated copies
  KIT.md                this guide
  kit/
    parts/01-core.js    tokens, DOM, icons, alignment timing, scene, common motion
    parts/02-text.js    header, subtitles, Markdown
    parts/03-editor.js  editor window and keystroke card
    parts/04-screen.js  screen recording frame
    parts/05-stage.js   goal cards, hint, path tiles, Git graph, Kit window
    variants/<X>.json   film variants B–J as line patches to the reference
    targets/lane-N.txt  lanes of four to five films defining which copies to generate
    targets/INVENTORY.md generated copies by film, lane, variant and body sha256
    targets/films.json  film settings { "<film>": { "variant": "B", "bodySha256": "…" } }
    README.md, tokens.css, components.css, people.js, sketch.js, sketch.css
```

`npm run video:prepare` (`video/_shared/sync.ts`) copies the shared files on the last line.
Copies stay out of Git. See `SHARED.md`.

The parts form a single closure `(function () { … })();`. `build-kit.ts` adds the opening and closing
lines and sets the order in `PARTS`. The linter parses each part separately.
Each part is ≤ 12 056 B (package limit of 20 000 B per file).

## Commands

```sh
node video/_shared/build-kit.ts          # write untracked kit.js copies as part of video:prepare
node video/_shared/build-kit.ts --check  # compare copies with parts and film hashes, exit 1 on mismatch
node video/_shared/sync.ts --check       # check the other shared film files
```

`scripts/video/kit/video-shared.test.ts` in `npm test` checks synchronization, generation and lane
integrity. Orphan settings, duplicate films and copies with banners outside the lists all fail.

## Reference and film variants

Refactoring must preserve the appearance of **every** published copy, including differences between films.

- `REFERENCE_SHA256` in `build-kit.ts` hashes the body without the banner for **variant A**, the
  reference kit.js on 19.10.2026 (then 13 of 30 copies). Never change the parts or this constant.
  Published films depend on them for reproducibility.
- A film variant (`B`, `C`, `D`, `E`, `F`, `G`) lives in `kit/variants/<X>.json` as
  `{ "variant": "X", "description": "…", "bodySha256": "…", "hunks": [...] }`. Each entry in `hunks`
  replaces lines in the reference body using `{ "start": <1-based line>, "remove": [...], "add": [...] }`.
  The patches come from comparing published copies with the reference (see `targets/INVENTORY.md`).
  `bodySha256` hashes the published body without the banner.
- A film entry in `kit/targets/films.json` looks like `{ "variant": "B", "bodySha256": "…" }`.
  The required `bodySha256` is the full value from `kit/variants/<X>.json` or `REFERENCE_SHA256` for A.
  Films without an entry use variant A and expect `REFERENCE_SHA256`.

> **SHA values:** `kit/targets/INVENTORY.md` shows only the first 12 characters of `bodySha256`.
> For `films.json` use the full `bodySha256` in `kit/variants/<X>.json` or `REFERENCE_SHA256` in `build-kit.ts`.

- Switch to generated `film/kit/kit.js` only when the body without the banner matches the published
  copy byte for byte. Its SHA-256 must match the configured film hash. The build checks each hash
  and refuses to write copies on reference or variant drift.
- Generated `film/kit/kit.js` files stay out of Git (`.gitignore`). No manual copies remain.

Keep local changes in a separate variant (H for `block-0a` with its own header `split`, I for
`landing-route`). Leave the parts untouched. Defer visual changes such as stray periods and
caption edits to a separate rendering task.

## Before and after frames

Switching to generated copies must preserve output. Capture key frames without rendering the whole film.

```sh
cd video/<film>/film
env HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_SKIP_SKILLS=1 \
  npx --yes hyperframes@0.8.166 snapshot --at <t1,t2,...> --no-end -o <directory> --describe false
```

Use scene midpoints from `scenes.json`. For the baseline, take a `snapshot` of a clean film from the
base branch where Git still tracked `film/kit/kit.js`. Compare with the working copy after
`node video/_shared/build-kit.ts`. Compare PNGs byte for byte (`md5`). Identical bodies require
diff = 0 (only the banner comment differs in the source). If diff ≠ 0, do not switch the copy.
Record the reason and diff in the lane report. Rendering is expensive. Run at most two renders
at once per machine and queue the rest.
