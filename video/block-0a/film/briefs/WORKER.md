# Scene contributor instructions for film 2, Markdown and Git

Work only in `video/block-0a/film` on `feat/film2-markdown-git`. Leave film 1 (`video/block-0/**`,
`.worktrees/block0-revoice`) untouched. Do not commit or push. The coordinator commits.

## Read first

1. `kit/README.md` covers components (`Kit.screen`, `Kit.aside`, `Kit.goals`, `Kit.gitGraph`, `Kit.kinetic`, `Kit.path`, `Kit.keycard`, `Kit.editor`, `Kit.subtitles`), the scene template, `S.t("phrase")` and pitfalls.
2. `../../../skills/course-video/{motion-rules,brand-spec,scene-brief,critique-loop}.md` covers motion, branding and self-review.
3. Read your `briefs/scene-NN.md` and the spoken block in `../storyboard.md`. Use Russian pronunciation and the course spellings on screen (Git, GitLab, Markdown, Commit, Push, Fork, Clone, Merge, main). Subtitles substitute terms automatically via `terms.json`.
4. For an example with a recording, run `git show 66f84526~1:video/block-0a/film/compositions/scene-03.html`. The pilot style is old but `Kit.screen`, withHover/noPulse and retiming still work. Run `assets/rec/retime-recordings.ts` by scene name.

## Deliverables

For each assigned scene write `compositions/scene-NN.html` using `<template id="scene-NN-template">`
and set `data-duration` to `duration` in `scenes.json`. For screen recordings run
`node assets/rec/retime-recordings.ts scene-NN-name` with recording-to-scene anchors from `S.t`
or alignment. Never speed up recordings. Only hold a frame or explicitly cut a static interval.
Outputs are `*.retimed.mp4` and `*.first.png`.

Find original 1920×1080 recordings in `assets/rec/*.mp4` (ignored by Git) and clicks in `*.clicks.json`.
Inspect a recording with `ffmpeg -i x.mp4 -vf "fps=2,scale=640:-1,tile=4x3" -frames:v 1 /path-to-session-scratchpad/x.jpg`
and open the JPG with Read. Use only the session scratchpad for temporary files. Never use `/tmp`.

## Mandatory rules

- Do not edit `kit/`, `tools/`, `scenes.json`, `index.html`, `terms.json` or other contributors' `compositions/*`. Report any required kit changes for the coordinator to combine.
- `tools/build-titles.ts` generates step cards (`scene-tN.html`). Treat the first 2 s of step N as covered by an overlay. Do not anchor anything underneath.
- Use `Kit.header(S, { duration: DUR })` with settings from `scenes.json` (step N of 10, computer steps 1–7 and GitLab steps 8–10, intro or summary for scenes 0, 0b, 11). Do not use the `parts` badge.
- Text must be ≥ 28 px with AA contrast. Keep content above y≈865 for subtitles. Use one accent per frame (coral, green only for completion), only Inter and JetBrains Mono Local, no faces or avatars. Check the corners even though GitLab recordings contain no other faces.
- Anchor each element to a word via `S.t("phrase")`, no more than 0.3 s early. Allow ≥3 words/s + 1 s for reading (`rd`/`read` in older scenes). Use one label per idea. Never repeat the header, tile or subtitle.
- Use at least two entrances (slide, pop, blur transition). Exits must be 25–35 % shorter. Keep elements visible while the voice still refers to them.
- Match course controls exactly. Use Sync Changes (never “Push button”), “Reviewer” (singular), Source Control, Initialize Repository, Commit, Publish Branch.
- Never show terminal commands without a spoken explanation.

## Checks under the lock

Repeat until clean.

- `node tools/scene.ts NN check` requires 0 errors and AA contrast. The script waits on `work/.snaplock`. Never remove it.
- `node tools/scene.ts NN snapshot --at <seconds-from-brief>` produces `snapshots/scene-NN/contact-sheet.jpg` and frames. Open every full frame with Read. Fix all visible issues including cropping, overlap, blank frames, contrast and adjacent elements. Check the opening frames (0, 0.1, 0.3) and final frame separately.
- Leave the full scene render to the coordinator unless requested.
- Always use `nice` and run no more than one browser process.

## Report

List created and changed files, check results (command, exit code, error count), contact sheet paths,
uncertainties and required kit changes. Omit the critique protocol. The coordinator scores the sheets.
