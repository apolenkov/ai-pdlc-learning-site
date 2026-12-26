# Film sound kit

## Sources

| Files                                    | Source                                                                         | Synthesis                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `swipe.wav`, `subdrop.flac`, `hover.wav` | Project library, `earshot forge` v2                                            | Synthesized when creating the library, as described below |
| `pop.wav`, `click.wav`, `typing.flac`    | Freesound via Openverse (InspectorJ CC BY 4.0, benzix2 and StrikeWhistler CC0) | Trimmed and normalized recordings                         |

The mixer (`tools/sfx-mix.ts`) uses the existing files without generating sounds.

For sound without music, three effects came from the maintainer's earshot forge v2
(`earshot forge <recipe> --budget 24 --variants 2`). Peak levels are −22 dBFS for `swipe.wav` and
`subdrop.flac` and −24 dBFS for `hover.wav`. All files are 48 kHz mono. `subdrop.flac` and
`typing.flac` use lossless FLAC, the rest WAV. The selected recipes are `swipe` for scene changes
(below 1 kHz), `hover` for highlights (99 % of energy above 4 kHz, outside the voice band) and
`subdrop` for bass as the poster disappears and at the tail.

See the headers of `tools/sfx-mix.ts` and `tools/sfx-gate.ts`. Define events in `<film>/sfx.json`
as `{ "hover": [[scene, "phrase"], …], "sub": [seconds, …] }`. Place hover 0.2 s after the spoken
phrase starts, clear of the first syllables. Swipe plays at every scene change. By default `sub`
includes the tail (end − 2.3 s).
Both profiles require −16 ± 1 LUFS, true peak ≤ −1.5 dBTP, trailing silence ≤ 1.5 s,
effects ≥ 9 dB below voice and hover no earlier than 0.15 s after phrase onset.
Without music, the gate ignores the expected critical “music 0 %” critique. With music
(`--music --duck`), ducking requires a receipt tied to the MP4 and stems (`tools/sfx-receipt.ts`).

## Motion effects added on 18.10 via Openverse

Three additions cover actions missing from the library. See the adjacent `credits.txt` for
sources, licenses and verbatim Freesound attribution.

| File          | Motion                   | Duration | Peak     | RMS   | Source and license                |
| ------------- | ------------------------ | -------- | -------- | ----- | --------------------------------- |
| `pop.wav`     | Block or heading appears | 0.201 s  | −22 dBFS | −39.2 | Freesound InspectorJ, CC BY 4.0   |
| `click.wav`   | Button or chip press     | 0.108 s  | −24 dBFS | −39.5 | Freesound benzix2, CC0 1.0        |
| `typing.flac` | Typing                   | 1.779 s  | −24 dBFS | −55.6 | Freesound StrikeWhistler, CC0 1.0 |

Peaks follow the existing convention of −22 dBFS for entrances and bass (`swipe`, `subdrop`)
and −24 dBFS for ticks and clicks (`hover`). This leaves `PEAK_DB` in `sfx-mix.ts` unchanged.

Processing uses `ffmpeg` to isolate one event, normalize the peak to target, trim silence at
peak − 45 dB (floor −75 dBFS) with 3 ms before and 10 ms after, then export 48 kHz mono PCM s16le.
`typing.flac` uses 7.00–9.20 s of the source (5 isolated keystrokes with silence between them).
The single search returned no keyboard sample shorter than 6.17 s. The pause measures −93.5 dBFS
(peak RMS in the quietest 300 ms window) versus −45.5 dBFS for the denser “Mechanical Keyboard Typing”
alternative, so each keystroke remains distinct.

## Music

The maintainer stores music sources outside Git. See `video/_shared/music/credits.txt` for the
rule covering every track and the source list. The hero v3.5 bed mixes two Matio888 tracks
(Freesound, CC BY 4.0). Keep lesson music very quiet or absent (owner decision on 18.10).
