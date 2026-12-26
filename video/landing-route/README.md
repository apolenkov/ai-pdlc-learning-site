# landing-route — public home page header film

**v2** was built on 30.11.2026. The home page was captured again after public PR ai-pdlc-learning#3.
Voice, subtitles, chapters and poster came from **v1**, built on 23.11.2026. The film targets
`figure.hero-media` on the public home page (marker `<!-- landing-film -->`). Its 5 chapters follow
the page order (Home, PDLC map, Intent and plan, Analysis, Reference). Duration 70.6 s, 17 cues,
−16.2 LUFS, true peak −5.42 dBTP (v1 −5.2), 2118 frames. Voice only, without music or effects.
Publish the 720p web version to release `media-v1` in the public repository at the URL in
`video-manifest.json`. Keep the 1080p master and renders outside Git. `MEDIA.sha256` records their
hashes and disk paths. After building, run `shasum -a 256 -c MEDIA.sha256` from this directory.
See OpenSpec `landing-route-film`.

## Contents

- `film/` uses hyperframes 0.8.172 and the overview film's page window template (`kit/pagewin.*`). Build `kit/kit.js` from `video/_shared/kit` variant I. `tools/scene.ts` copies it into the scene as a file.
- `film/assets/page/` contains the published home page capture (public main `08a31ac3`, 1664×2307 CSS × DPR 2, v1 `16d112d`, 2091) and section rectangles. `film/tools/shoot-page.ts` writes both, updates `R` in `kit/pagewin.js` and sets page height in `kit/pagewin.css`. Scenes have no manual coordinates.
- `film/work/vo-input.md` holds narration (5 blocks, 847 characters). `tools/wrap-scene.ts` builds `compositions/` from `film/work/scenes/NN.js`.
- `film/assets/vo/scene-NN.*` uses Allan, `eleven_v4`, with a 2.0 s lead in scene 1. Word timings come from ElevenLabs synthesis (with-timestamps). Source blocks live in `film/assets/vo/`.
- `landing-route.vtt` contains subtitles (`tools/make-vtt.ts`). `landing-route.chapters.{json,vtt}` lists chapters by scene (`tools/make-chapters.ts`).
- `landing-route-poster.webp` is a 1280×720 poster from web frame 0. The “● AI PDLC Learning” label moved up 80 px (23.11) to clear the player controls at 1440. `tools/assemble.ts` writes frame 0 without the shift. Repeat it after rebuilding.
- `video-manifest.json` records the MP4 URL and sha256, master, poster and `tracks` (subtitles, VTT and JSON chapters) with hashes and sizes. `MEDIA.sha256` covers the same files plus scene voices. `film/tools/pin-media.ts` writes both. `scripts/video/player/landing/landing-route-film.test.ts` checks them.

## Build

```sh
node video/landing-route/film/tools/shoot-page.ts https://apolenkov.github.io/ai-pdlc-learning-site/
node video/voice-landing.ts --only=landing-route # reuse voice, paid synthesis only with --synthesize (requires elevenlabs-proxy from Keychain)
cd video/landing-route/film
node tools/wrap-scene.ts && node tools/build-index.ts .
node tools/make-vtt.ts ../landing-route.vtt && node tools/make-chapters.ts
for n in 1 2 3 4 5; do node tools/scene.ts $n check && node tools/scene.ts $n render || exit 1; done # inspect frames with node tools/scene.ts N snapshot --at 1,5,9
node tools/assemble.ts && # renders/final/: 1080p, 720p, poster
  cp ../landing-route-poster.webp renders/final/ && # v2: preserve v1 poster or pin-media takes frame 0 from assemble.ts
  node tools/pin-media.ts # manifest, MEDIA.sha256 and poster beside the manifest
```

`tools/assemble.ts` joins scene renders and pads each voice track with silence to the scene length.
It normalizes loudness in two passes (loudnorm −16 LUFS, measurement followed by a pass using that
measurement). If linear gain would exceed −5.5 dBTP, ffmpeg switches to dynamic mode. Limit peaks
to −5.2 dBFS before AAC encoding. Each scene must have exactly duration × 30 frames. For the final
720p version require total scene duration × 30 frames, equal track lengths, clean decoding,
−16 ± 0.5 LUFS and true peak ≤ −4.5 dBTP. Use `cwebp` for the poster (Homebrew ffmpeg lacks libwebp).

## v2 checks

- `tools/shoot-page.ts` captured the public home page on 30.11. Camera points moved with their sections (PDLC strip +212, Intent and plan +237, Analysis +236, Reference +215).
- Scene 01 places “To the outcome” above the right edge of the title, with the player on the right and description below. “One route” fades out first. Scene 02 rings “Practice” at `ctas[4]` (`ctas[3]` is the stage 04 maturity map). “In progress” marks nodes 03, 05–07, leaving “Maturity map →” links clear. Scene 04 rings both cards in “02 · Analysis”. The first callout says “Maturity levels” after “Analysis maturity levels” (v1 voice says analysis maturity map).
- `hyperframes check` found 0 errors and warnings across five scenes. `assemble.ts` produced 2118 frames, 70.6 s, −16.2 LUFS, true peak −5.42 dBTP.
- `scripts/video/player/landing/landing-route-film.test.ts` checks that callouts never overlap within a scene. Wait for the previous one to fade completely (0.3 s after `until`).
- Subtitles, chapters, voice and poster match v1 byte for byte. Copy the v1 poster into `film/renders/final/` before `tools/pin-media.ts` or frame 0 from `assemble.ts` replaces it. All five scenes were compared with v1 at matching timestamps.

## v1 checks

- `hyperframes check` passed all five scenes at actual timings. Spotlight transitions finish before scene end (Codex review).
- The map overview (scenes 1, 2, 5) uses camera Y 330 to keep the frame below the header and the title intact.
- Subtitles contain 17 cues of 1–7 s each. `tools/make-vtt.ts` splits on colons or semicolons only for sentences longer than 62 characters.
- Review covered scene boundaries and all callouts. The PDLC map callout obscured the title below the link and would point to Reference on the right. Only the ring remains.
- Whisper matched the narration. The long run missed the phrase about courses for the first two stages. A separate run on scene 2 found it.
- `scripts/video/player/landing/landing-route-film.test.ts` verifies that the private team site name, development team and audit are absent.
