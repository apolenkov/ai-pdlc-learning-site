# Frame components, header, subtitles and screen recording

See section 4 of [README.md](README.md) for calling conventions.

### 4.1 Header `Kit.header(S, { chapter, step, total=14, duration, parts, progress=[0,1], mode, enter })`

With `header: { mode: "parts", total: 9 }` the left shows “Part N ·” and the part title.
The right shows one row of 9 chips. The following describes default mode.

The left shows “Step N · M left” (`.k-step`, “last step” at step 14). Two groups of 7 segments
(`.k-prog`) on the right have labels above them, “On the computer · steps 1–7” and “In GitLab · actions 8–14”.
Segments are 62×46 px with 24 px numbers. Completed segments have accent fill and dark numbers.
The current segment has a glowing outline, light number and progress bar filling from `progress[0]`
to `progress[1]` over `duration` (for steps spanning scenes use `progress: [0.5, 1]`).
Dim remaining segments and brighten the current group label. Tokens `--k-seg-*` meet AA contrast.

- `step: N` is a normal step scene. Its card uses `enter: true, progress: [0, 0]` to transition over 0.15–0.75 s. The previous segment settles into completed state, the next lights up and step text changes. Scene N continues without another transition.
- `step: null, mode: "intro"` dims all segments and shows “14 steps in two parts” (scene 0, `enter: true` fades in the header on T0).
- `step: null, mode: "done"` (default for `step: null`) fills all segments and shows “Done” (scenes 15, 16, `enter: true` fills the last segment on T15).
- The part badge (`.k-part` below the header) uses `parts:[{n, name, at}]` to change “Part n · name” with a vertical mask. Keep `chapter` for compatibility. Step numbers determine groups.

Call `Kit.header(S, { chapter, step, total: 14, duration, parts })` in every scene. Header y 20–106,
badge 128–188. Keep content at or below y 200 on screen.

### 4.2 Subtitles `Kit.subtitles(S, { maxChars=62, hold=0.35 })`

Read text and timing from alignment. Sentences end at `.`, `!`, `?` or `…`. Beyond `maxChars`,
balance halves at commas, colons or dashes, falling back to spaces. A cue appears on its first
character and ends before the next cue or `hold` after its last character. CSS clamps to two lines.
See `S.cues`, `.k-sub` and `.k-sub-pill`.

**block-0:** keep burned-in subtitles above native controls with `.k-sub { bottom: 130px }`
(≥12 % of frame height, previously 44 px in block-0a). End all other content above ~y 865
(subtitle bottom ≈ 955, room for two lines).

### 4.5 Screen recording `Kit.screen(S, o)`

Camera keys accept `protect: [{ x, y, w, h }]` in source pixels. `Kit.screen` and `scr.camera()`
throw `Error` synchronously if the final frame clips any protected rectangle. Checks account for
scale, center clamping to recording bounds and actual window height (possibly below `1080 / scale`).
Check every declared key including the first, stricter than the 0.5 s hold threshold.
Inspect intermediate motion frames with snapshots.

`Kit.layout` offers **left** by default (1180 px window at x 96, y 240, height ≤705 px,
right column for hints and key cards at `Kit.layout.rightX` = 1304, `Kit.layout.rightW` = 520).
**wide** (`layout:"wide"`) removes the column and centers a 1500 px window at x 210, y 200,
height up to 740 px. The camera crops excess height. Overlay hints at the bottom.
Explicit `x`, `y`, `w`, `h` override layout.

```js
const R = Kit.layout;
const scr = Kit.screen(S, {
  parent: s5,
  natural: { w: 1920, h: 1080 },
  video: {
    el: '#rec-open',
    poster: 'assets/rec/scene-02-open.first.png',
    start: 22.4,
    duration: 9.0,
    clicks: [{ t: 1.66, x: 307, y: 95, label: 'New File' }],
  },
  camera: [
    { t: 21.3, cx: 330, cy: 170, scale: 2.2, dur: 1.0 },
    { t: 30.1, cx: 960, cy: 540, scale: 1, dur: 1.2 },
  ],
});

scr.show(at);
scr.areas([
  { text: 'source text', x0: 420, x1: 1170, tone: 'accent', at: t('source') },
  { text: 'reader view', x0: 1170, x1: 1920, tone: 'ok', at: t('right'), align: 'right' },
]);
scr.camera(at, { cx, cy, scale }, dur, ease);
```

Use recording pixels for natural size and x0/x1. For a still use `src: "assets/rec/step.png", from: { x: 840, y: 520 }, clicks: [{ t: t("text,"), x: 1393, y: 52, label: "…" }]`.
Camera center `(cx, cy)` uses recording pixels. `scale` is relative to fitting the full width
(1 = full, 2 = twice as close). Always fill the window without exposing edges. The window and
shadow shift slightly during zoom for parallax.

The cursor (`.k-cg` with `.k-ring`, `.k-pulse` and arrow) moves between clicks in ≤1 s and pulses
at each click. Without clicks there is no cursor. It fades after `cursorHold` (1.2 s after the
last click, `0` disables fading). The click `label` appears for 1.6 s above the left edge
(`.k-clk` shares space with `areas`). Paste the click array `[{"t","x","y","label"}]` directly.
Coordinates use recording pixels and `t` starts at recording time zero.

**MP4 recording verified by rendering**

1. Put `<video>` in static scene markup. The builder finds videos before scripts run and cannot substitute JS-created videos.

   ```html
   <video
     id="rec-open"
     class="clip"
     src="assets/rec/scene-02-open.mp4"
     muted
     playsinline
     data-start="22.40"
     data-duration="9"
   ></video>
   ```

   Set numeric `data-start` to the scene time when playback starts (phrase time − recording time).
   For a click 1.66 s into the recording aligned to “create a file”, use `data-start = timeOf − 1.66`.
   Set `data-duration` to at least the file length. `Kit.screen` throws if these differ from
   `video.start`/`video.duration`. Keep `muted`.

2. A shorter recording holds its final frame until `data-duration`. Before `data-start` the video is hidden. Supply the first frame as `poster` via `ffmpeg -i x.mp4 -frames:v 1 x.first.png` to avoid a white window. Use it as the layer background. Never place `<img>` beside the video in that layer because it breaks frame substitution.
3. `node tools/scene.ts N render` adds `--video-frame-format png` to avoid JPEG artifacts on UI text.
4. For 1920×1080 footage in an 1180 px window, zoom to the narrated area (`scale` 1.7–2.2).

Scene 1 verified synchronization of New File, paste and save with narration.

**Matching recording to speech in block-0a.** Find anchors and recording names in
`video/block-0a/film/assets/rec/retime-scenes-05-14.ts` and instructions in
`video/block-0a/film/kit/README.md`. From the repository root run
`node video/block-0a/film/assets/rec/retime-scenes-05-14.ts <name>`.

1. Use `<video id class="clip" src="…retimed.mp4" muted playsinline data-start="…" data-duration="…">` through the end of the shot, with `data-duration` at least the file length.
   Use matching values in `video: { el, start, duration, poster, clicks }`. `clicks[].t` uses retimed recording time. The kit adds `start` automatically. Only label key clicks with `label` to prevent overlap.

For a second recording in scenes 6, 8, 9, 12 use another `<video>` and another `Kit.screen` in its own stage.
