# Rebuild a scene from a clean clone

- Git stores only `*.alignment.json` for the narration. First download `film/assets/vo*/` with `npm run video:fetch-sources`.
  After recording new narration, run `node scripts/video/release/sources/pack-film-sources.ts <film>`,
  upload the archive to `media-v1` and commit `sources-manifest.json`. If the manifest has no `url`
  (`block-0`), do not publish it or upload the archive. If you remove a duplicate, remove its manifest entry.
  `MEDIA.sha256` stores hashes for all MP3 files and renders. To render any scene of any film again, run
  `node tools/scene.ts N render` from `film`. Splice it into the Registry master with ffmpeg using
  `master.url` from `video-manifest.json`.
- Verified on practice step 2 (scene 3). Frames match the master with PSNR ≈48 dB.
- `block-r4new` lost its original narration. Blocks 0b–6 were recovered from the master using per-scene audio,
  Whisper for words and the storyboard for text. Word timings are approximate and scene PSNR is ≈36 dB.
  Record new narration with `tools/voice.ts` the next time you edit these scenes.
- Block 0, "Why we are changing the process", has two versions. Files in `assets/vo` match `MEDIA.sha256`
  (the Registry master). The author still holds the later narration for parts 2, 3, 6 and 8 outside Git.
- `video/_shared` holds the canonical shared film files (`tools/*.ts`, `kit/*`, fonts, sketches, dictionaries
  and `hyperframes.json`). GSAP comes from the `gsap` npm package. Run `npm run video:prepare` to distribute
  files by `film-files.json`. Keep copies out of Git. `npm run video:check` and
  `scripts/video/kit/video-shared.test.ts` catch mismatches, stale copies and duplicates.
  The same preparation command distributes variants shared by several films (`build-index`, `components.css`,
  `sketches.js` and narration blocks) using `video/_shared/film-copies*.json`. See `video/_shared/SHARED.md`.
  `build-kit.ts` builds `kit/kit.js` outside Git.
- For `block-0` and `block-0a`, the Registry holds 74 of the 89 MP4 recordings in `MEDIA.sha256`
  (packages `block-0a-rec` and `block-0-rec`). See `video/<film>/rec-manifest.json` for the list and SHA-256 hashes.
  `node video/_shared/fetch-rec.ts block-0a` downloads recordings to `film/assets/rec`. The other 15
  (`*.v3.*` derivatives and old draft films) appear under `missing` in the manifest.
  `derive-*.sh` and `retime-*.py` build `*.v3.*` from sources. Compare frames because ffmpeg versions can produce
  different MP4 bytes.
