# Voice-only audio

Training films use only scene narration. Do not add background music, effects or a bed. Never use `sfx-mix --music`, `bed-loop` or `mix-ducked` for this course. Set `"audio": "voice-only"` in the film manifest. Only films without this field show the "Music and sound" line on the page. `scripts/video/release/video-manifest-voice-only.test.ts` checks every manifest. Films awaiting a rebuild belong in `VOICE_ONLY_PENDING` (the list can only shrink). Record exceptions with reasons in `VOICE_ONLY_EXCEPTIONS`.

Build with `video/_shared/tools/voice/voice-only.ts` and one config per film (`voice-only-config/v1` with `id`, `pin`, `video.timeBase`, `base.samples48`, `expectedDelta16`, `replicas` and `results.root`). Resolve relative paths from the config directory. Run from the repository root. The builder verifies input and ffmpeg hashes and writes only to the results directory outside Git.

```sh
node video/_shared/tools/voice/voice-only.ts --from-pin <config.json> --plan-only
node video/_shared/tools/voice/voice-only.ts --from-pin <config.json>
```

- Modes. Always start with `--plan-only`. It checks the config and input hashes and prints the plan and arguments without running ffmpeg. For a released film, `--from-pin` reads the pinned 720p file with finished audio. Line delay is `data-start × 48000 + δ` where δ is the measured pin offset, `expectedDelta16` × 3. The builder stops if the field is missing. For r3, 80 becomes 240 samples or 5 ms. For a new film, `--from-render` reads the bare render `renders/<film>.raw.mp4` with δ = 0.
- Build. Rebuild the voice bus from `assets/vo/scene-*.mp3` over silence spanning the base, with `adelay` in 48 kHz samples and `amix normalize=0`. Trim lines longer than `data-duration`. Run loudnorm twice with I −16, LRA 11 and filter ceiling TP −2.5. Pass two uses measurements from pass one (`linear=true`). Encode AAC-LC mono at 48 kHz, 128k, copy the video and use `+faststart`.
- Acceptance. Require integrated loudness I from −16.5 to −15.5 inclusive and true peak ≤ −1.5 dBTP. The builder remeasures both with ebur128 after encoding and also checks loudnorm `output_i` and `output_tp` from before the limiter and encoder. Reject `BUILT_P6_FAIL`. The receipt records `encodedIntegratedLufs` and `encodedTruePeakDb`.
- Encoder. Defaults are `aac` and `--audio-bitrate 128k`. For block-i2 and block-i4, `--audio-bitrate 192k` changes only `-b:a` on pass two. Filters, loudness, delays and video stay unchanged. Leave other accepted files intact. Both bitrates require the same P6 window after AAC and exact base length under P4. If encoded true peak exceeds −1.5, pass two retries once with `aac_at` at the same bitrate. Keep the rejected file alongside as `*.aac-rejected.mp4`. See `encoder` and `fallbackReason` in the receipt. Alternatively, `--pre-encoder-ceiling-db X` adds a limiter between loudnorm and encoding, with no encoder switch or retry. Final loudness may fall below the window. `aac_at` can change length. It previously added 640/960 samples to block-i2/i4, and a −5 dB ceiling gave I −17.05/−17.16. Both alternatives remain rejected.
- Checks outside Git. The maintainer keeps independent tools and `thresholds.proposed.json` in working materials outside the repository. Keep summaries and reports out of Git. Run the builder, then `clean-bus.mts --config … --receipt <receipt> --out-dir …` (bus without loudnorm or codec), then `qc.mts --config … --candidate … --original … --bus … --out <new directory>` (format, length, loudness, pauses, joins). Run `position-check.mts run` on original and candidate, then `compare` (line positions and coefficient at least as good as the original within 0.003). Run `asr-check.mts run` on candidate, original and clean bus, then `compare` (word tolerance against the clean bus is the greater of 1 percentage point and 3 words. A line is missing if its window falls below −40 dBFS). If tools are missing, tell the owner the procedure cannot be reproduced. Never recreate them from memory.
- Failure. If any check fails, retain the old audio, leave the manifest and Registry untouched and add the film to the test exceptions with a reason. All checks still apply at 192k. Preparation branch pins may refer to versions awaiting upload. They do not prove publication or live readback. Update the Registry and site only after separate authorization and listening.
- Limits. MP4 files live outside Git, so CI cannot check audio. PASS confirms the numbers only. Listen to the start, joins between lines and ending separately before uploading to the Registry.

## 192k bitrate for block-i2 and block-i4

`--audio-bitrate` accepts only `128k` (default) and `192k`. The builder rejects other values before starting processes or writing results. Use native `aac` at `192k` for block-i2 and block-i4 candidates. Add no limiter or other filters. Leave other films at their current bitrate.

Run this example from the repository root with verified inputs for each film and a fresh results directory.

```sh
CONFIG_I2=/absolute/path/to/block-i2.local.json
CONFIG_I4=/absolute/path/to/block-i4.local.json
OUT=/absolute/path/to/new-candidates

node video/_shared/tools/voice/voice-only.ts --from-pin "$CONFIG_I2" --audio-encoder aac --audio-bitrate 192k --out-dir "$OUT/block-i2" --plan-only
node video/_shared/tools/voice/voice-only.ts --from-pin "$CONFIG_I4" --audio-encoder aac --audio-bitrate 192k --out-dir "$OUT/block-i4" --plan-only
# Only after checking the plan:
node video/_shared/tools/voice/voice-only.ts --from-pin "$CONFIG_I2" --audio-encoder aac --audio-bitrate 192k --out-dir "$OUT/block-i2"
node video/_shared/tools/voice/voice-only.ts --from-pin "$CONFIG_I4" --audio-encoder aac --audio-bitrate 192k --out-dir "$OUT/block-i4"
```

- `--plan-only` prints first-pass arguments. The `voice-only-receipt/v2` build receipt records `audioBitrate`, the actual `encoder`, second-pass arguments `argv2`, final loudness and true peak.
- These commands prepare a candidate. `BUILT` confirms only loudness and true peak. Follow the acceptance procedure above for the remaining checks. The commands leave manifests, `MEDIA.sha256`, test exceptions and the release unchanged.
