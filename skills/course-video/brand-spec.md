# Course video brand and specifications ("Studio", variant B)

All scenes and films share one source of truth, `video/<block>/film/kit/tokens.css`. Make style changes only there. The kit lives in `video/block-0/film/kit/` with a copy in block-0a. This summary saves you a trip to the file.

| Item | Value |
| --- | --- |
| Frame | 1920×1080, 30 fps. Header y 20–106, content from y 200 to about 865, subtitles below (bottom ≥ 130 px) |
| Background | `--k-bg #0f1115`, grid `--k-grid`, warm glow `--k-glow` |
| Text | Primary `--k-text #eef0f3`, secondary `--k-text-2 #a3a9b4`, minimum 28 px, AA contrast |
| Accent | Coral `--k-accent #ff7a59` (+ `--k-accent-soft #ffb59f`, `--k-accent-tint`), one accent per frame |
| Status | Done/verified `--k-ok #3ccf91`, reference `--k-info #7cc4ff` |
| Panels | `--k-panel #171a21`, `--k-panel-2 #1d212a`, line `--k-line #2a2f3a`. Corner radii for windows, cards and tiles are 22, 24 and 22 respectively |
| Fonts | Only Inter (text) and JetBrains Mono Local (code, paths, commands). Never use `monospace` or `Menlo` |
| Sizes | Header 30, part 38, label 30, body 32, subtitles 42, code 30, goal 46 (px) |
| Motion | Enter 0.7 s `power3.out`, exit 0.55 s `power2.in`, pop 0.6 s `back.out(2)`, camera 1.2 s. Blur 14 px, scale 0.95↔1.05 between shots |
| Sketches | Draw people as single-outline vectors, white `#eef0f3` on dark with one coral accent. Avoid caricatures. Use `viewBox 640×480`, sources `assets/sketches/*.svg`, build `tools/build-sketches.ts`. Show the action in the sketch and the result on the adjacent card without repeating the caption |
| Names | Use `TEAM_NAME` from `docs/pages/sdlc-development/course-names.json`. Never hardcode it in speech or frames. Use `tools/build-titles.ts` for title cards |

Keep the film dark even though the course site uses a light theme (`learning-enhancements.css`). Match the terms, part names and captions on the pages.
