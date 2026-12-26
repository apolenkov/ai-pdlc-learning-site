# Motion rules for course videos

The prompt covers only a small part of scene design. Before writing any scene, read these rules, the brand guide (`brand-spec.md`), the scene brief (`scene-brief.md`) and the critique process (`critique-loop.md`).

## Avoid these patterns (deduct one point per violation)

1. Centered text on a gradient without a diagram, sketch or card to anchor it. Use a grid, window, sketch or kit tile.
2. Identical entrances for every element, such as fading in from below with the same delay. Use at least two meaningful entrances. Slide in an explanation, pop in a result, use blur/scale for a transition.
3. Movement with no purpose. For each motion, ask what the viewer learns from it.
4. Elements mistimed against speech. Show each element between 0.3 s before its cue word and the word itself. Use only `S.t("phrase")` for timing.
5. Repeated meaning in a frame, such as a label duplicating a header, tile or subtitle.
6. Decorative icons, glow or shapes without meaning. Use one coral accent per frame and reserve green for done/verified.
7. Text below 28 px, contrast below AA or content below y≈865 in the subtitle area.

## Three timing rules (motion-design skill, D34)

- Make exits 25–35% shorter than entrances (`--k-dur-in` 0.7 s → exit ≈0.5 s).
- Keep meaningful elements visible and still while their words are spoken. Fade them only after the cue ends.
- Leave 100–200 ms of stillness between beats after each meaningful element appears.

## Rhythm

- Focus on one thing at a time. The brief names what viewers should see first. Keep other elements quieter (`--k-text-2`, smaller size) or hidden until needed.
- Follow the narration. Introduce at most one new idea every 2–3 s. Allow ≥3 words/s + 1 s for reading (checked by `read()` in scenes).
- Make the "before" state warm and crowded (soft accent, tangled arrows) and the "after" state calm (one line, green).
