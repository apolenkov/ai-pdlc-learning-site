# Isolated p4 mockups

Use these sources to review frame structure only. Timings are provisional. Scene 03 deliberately
shows sequential substeps of six conceptual steps. Scene 05 has eight states. Never copy durations
or boundaries into the film or alignment. There is no voiceover, S.t or artificial alignment.
Content and dimensions come from Studio.

## Build and source gate

From the worktree root run

```sh
node video/block-p4/film/mockups/build.ts
node video/block-p4/film/mockups/check-source.ts
node video/block-p4/film/mockups/prepare-review.ts <OUT-outside-worktree>
```

The generator writes only inside mockups. See [snapshot-times.json](snapshot-times.json) for
timings and midpoints. Each state allows ≥words/3+1 s after the full reveal. New UI pairs appear
before the command. Commands may still exceed the future voiceover. The alternative is the compact
route with a guide link in the [scene 03 brief](../briefs/scene-03.md).

## Self-contained HyperFrames project

Git stores no copies of kit, fonts or GSAP. Generated HTML references local kit/assets. Run
prepare-review before launching these portable sources. It copies exact local resources into
OUT/projects/scene03, scene05 and title05 and records source and destination hashes in
mockup-source-proof.json. Never duplicate resources in Git. For title05 use the actual production
scene-t5.html without retyping its text. KIT_SCENES t5 comes from scenes.json. Keep the 2 s duration.

Coordinate LANE before running check and snapshot from each prepared project on pinned 0.8.164.
In run2 all three projects had 0 errors and AA contrast of 82/82, 56/56 and 65/65. The scenes had
18 and 9 advisory lint warnings for density and nested structure. The review retained 21 + 12 + 6
full PNGs and contact sheets. The first parent traversal errors are in run1 (no browser launched).
The source gate alone cannot grant a visual PASS.

## STOP for title card reading time

Check the exact lead about planning, code and statuses, and archive against production source.
Five words require 2.667 s. The entire 11-word card needs 4.667 s. A 2 s duration with a 0.3 s
exit leaves 1.7 s of static hold. **STOP, no PASS**. Actual title snapshots at
0 / 0.1 / 0.3 / 1 / 1.69 / 1.97. Never change duration automatically. The integrator decides.

The independent Muse xhigh reviewer scored the actual sheets for scenes 03 and 05 at 16/16 each
with no 0. See reports [03](../critique/scene-03.md) and [05](../critique/scene-05.md).
This meets the mockup self-review threshold before independent review. Audio and film acceptance
still require checking speech, VTT and screen after alignment approval.
