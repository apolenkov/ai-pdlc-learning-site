#!/usr/bin/env node
// Video sound: SFX from video/_shared/sfx on top of the finished mp4's voiceover. The picture is not re-encoded.
// node video/_shared/tools/sfx/sfx-mix.ts <film dir> <source.mp4> <out.mp4>
// Reads <film>/sfx.json, <film>/scenes.json, <film>/assets/vo/scene-NN.alignment.json; the master is brought to −16 LUFS (single standard),
// true peak ≤ −1.5 dBTP (alimiter). Writes <out>.sfx.json next to it — the report for sfx-gate.ts.
//
// Video with music (v3.3): the `--music <file>` flag is added, then the master goes
// through two-pass loudnorm (linear gain and a limiter on TP), and the music ducks under the voice:
// --music-offset <s> position in the track sounding at 0 s of the video (the beat grid comes from a script kept outside Git)
// --music-gain <dB> bed level; --music-fade <s> — fade-out at the end (default 1.5)
// --sfx-gain <dB> effects bus level
// --duck-threshold <l> --duck-ratio <n> --duck-attack <ms> --duck-release <ms> — sidechaincompress under the voice
// --lufs <n> --tp <n> goals: I and true peak (for videos with music −16 ±1 LU and ≤ −4 dBTP)
// --stems <dir> save the stems (voice/music/music-ducked/sfx) — evidence and the duck measurement
// Without music the path is unchanged: −16 LUFS, alimiter, the ceiling is lowered until true peak is in tolerance.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isAlignment, isObject, isStrings, parseAs, readAs } from '../../json-guards.ts';
import {
  type Alignment,
  hoverByScene,
  planEvents,
  type SceneEntry,
  type SfxFileConfig,
  type SfxKind,
  timelineScenes,
} from './sfx-plan.ts';

const here = dirname(fileURLToPath(import.meta.url));
const SFX = resolve(here, '../../sfx');
// subdrop and keys (typing.flac) are FLAC: same PCM, but WAV weighed more than the threshold.
const SFX_FILES: Record<SfxKind, string> = {
  swipe: 'swipe.wav',
  hover: 'hover.wav',
  subdrop: 'subdrop.flac',
  pop: 'pop.wav',
  click: 'click.wav',
  keys: 'typing.flac',
};
const sfxFile = (kind: SfxKind) => join(SFX, SFX_FILES[kind]);
const TARGET_LUFS = -16;
const CEILING = 0.82; // −1.7 dBFS: headroom for true peak after AAC; if the codec is still above −1.55, the ceiling is lowered
const PEAK_DB: Record<SfxKind, number> = {
  // the peaks of the set's files, see sfx/README.md
  swipe: -22,
  hover: -24,
  subdrop: -22,
  pop: -22,
  click: -24,
  keys: -24,
};

// --- args: "--key value" takes a value, the rest are positional ---
const argv = process.argv.slice(2);
const WITH_VALUE = new Set([
  '--music',
  '--music-offset',
  '--music-gain',
  '--music-fade',
  '--sfx-gain',
  '--duck-threshold',
  '--duck-ratio',
  '--duck-attack',
  '--duck-release',
  '--duck-level-sc',
  '--duck-flat-ratio',
  '--duck-flat-threshold',
  '--duck-flat-attack',
  '--duck-flat-release',
  '--lufs',
  '--tp',
  '--stems',
]);
const collectPositional = (): string[] => {
  const out: string[] = [];
  let skip = -1;
  argv.forEach((a, i) => {
    if (i === skip) return;
    if (WITH_VALUE.has(a)) skip = i + 1;
    else out.push(a);
  });
  return out;
};
const positional = collectPositional();
const flag = (name: string, dflt: string): string => {
  const i = argv.indexOf(name);
  return i < 0 ? dflt : String(argv[i + 1]);
};
const num = (name: string, dflt: number): number => Number(flag(name, String(dflt)));
const [film, src, out] = positional.map((p) => (p ? resolve(p) : ''));
if (!film || !src || !out)
  throw new Error('usage: sfx-mix.ts <film dir> <source.mp4> <out.mp4> [--music …]');
const music = flag('--music', '') ? resolve(flag('--music', '')) : '';
const musicOffset = num('--music-offset', 0);
const musicGain = num('--music-gain', 0);
const musicFade = num('--music-fade', 1.5);
const sfxGain = num('--sfx-gain', 0);
const duckThreshold = num('--duck-threshold', 0.000976563);
const duckRatio = num('--duck-ratio', 1.5);
// level_sc — the sidechain's native gain: the sidechaincompress threshold is clamped at −60 dB, the needed
// depth is made up by boosting the sidechain (k>1 — like a lower threshold)
const duckLevelSc = num('--duck-level-sc', 2.18);
const attackMs = num('--duck-attack', 150);
const releaseMs = num('--duck-release', 300);
// sidechain leveler: the voice is compressed hard and with a low threshold so the level under the ducks
// barely depends on word loudness (otherwise the duck drifts with the phrase); 1 — off
const flatRatio = num('--duck-flat-ratio', 20);
const flatThreshold = num('--duck-flat-threshold', 0.003);
const flatAttackMs = num('--duck-flat-attack', 5);
const flatReleaseMs = num('--duck-flat-release', 60);
const targetLufs = num('--lufs', TARGET_LUFS);
const targetTp = num('--tp', -1.5);
const stemsDir = flag('--stems', '') ? resolve(flag('--stems', '')) : '';

const isPairs = (value: unknown): boolean =>
  value === undefined || (Array.isArray(value) && value.every((pair) => Array.isArray(pair)));
const isSfxConfig = (value: unknown): value is SfxFileConfig =>
  isObject(value) &&
  isPairs(value.hover) &&
  (value.sub === undefined || Array.isArray(value.sub)) &&
  (value.events === undefined || (Array.isArray(value.events) && value.events.every(isObject)));
const isScenes = (value: unknown): value is SceneEntry[] =>
  Array.isArray(value) &&
  value.every((scene) => isObject(scene) && typeof scene.duration === 'number');
const ff = (args: string[]) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], {
    stdio: ['ignore', 'inherit', 'inherit'],
  });
// ffmpeg writes measurements to stderr
const ffLog = (args: string[]): string =>
  spawnSync('ffmpeg', ['-hide_banner', ...args], { encoding: 'utf8' }).stderr;
const cfg = readAs(join(film, 'sfx.json'), isSfxConfig);
const scenes = readAs(join(film, 'scenes.json'), isScenes);
const timed = timelineScenes(scenes);
const plan = hoverByScene(scenes, cfg);
const emptyAlign: Alignment = { characters: [], character_start_times_seconds: [] };
const alignment = (n: number | string): Alignment => {
  for (const base of [`scene-${n}`, `scene-${String(n).padStart(2, '0')}`]) {
    const path = join(film, `assets/vo/${base}.alignment.json`);
    if (existsSync(path)) return readAs(path, isAlignment);
  }
  throw new Error(`sfx-mix: нет alignment для сцены ${n}`);
};
const aligns = timed.map(() => emptyAlign);
const alignForHover = (): void => {
  for (const [index] of plan.hover ?? []) {
    const entry = timed[index - 1];
    if (entry?.n === undefined) throw new Error(`sfx-mix: сцена ${index} из hover вне таймлайна`);
    aligns[index - 1] = alignment(entry.n);
  }
};
if (!plan.events) alignForHover();
const filmDur = timed.reduce((sum, scene) => sum + scene.duration, 0);
const events = planEvents(
  timed.map((s) => s.duration),
  aligns,
  plan,
);
const musicIndex = events.length + 1;

// voice peak — for the report (volumedetect writes to stderr)
const peakOf = (args: string[]): number => {
  const r = ffLog(['-i', src, ...args, '-af', 'volumedetect', '-f', 'null', '-']);
  const found = /max_volume: (-?[\d.]+) dB/.exec(r)?.[1];
  if (found === undefined) throw new Error('sfx-mix: volumedetect не сообщил max_volume');
  return Number(found);
};
const voicePeak = peakOf(['-vn']);

const inputs = ['-i', src, ...events.flatMap((e) => ['-i', sfxFile(e.kind)])];
if (music) inputs.push('-i', music);
const legs = events.map((e, i) => {
  const ms = Math.round(e.t * 1000),
    l = 1 - Math.max(e.pan, 0),
    r = 1 + Math.min(e.pan, 0);
  return `[${i + 1}:a]adelay=${ms}|${ms},pan=stereo|c0=${l}*c0|c1=${r}*c0[e${i}]`;
});
const sfxBus =
  `${events.map((_, i) => `[e${i}]`).join('')}amix=inputs=${events.length}:normalize=0:duration=longest,` +
  `volume=${sfxGain}dB[sfx]`;
const voice = '[0:a]aformat=channel_layouts=stereo,aresample=48000[v]';
// in the music mix the voice is needed twice (in the bus and in the duck chain) — a label is handed out once, hence asplit
const voiceSplit = '[0:a]aformat=channel_layouts=stereo,aresample=48000,asplit=2[v][vsc]';
const musicLeg =
  `[${musicIndex}:a]atrim=${musicOffset}:${(musicOffset + filmDur).toFixed(4)},asetpts=PTS-STARTPTS,` +
  `aformat=channel_layouts=stereo,aresample=48000,volume=${musicGain}dB,` +
  `afade=t=out:st=${(filmDur - musicFade).toFixed(4)}:d=${musicFade}[mpre]`;
/**
 * Duck chain: music `music` ducks under voice `voice` to output `out`. The sidechain is
 * pre-levelled by a low-threshold compressor, so the duck depth stays in a narrow corridor across
 * different word loudness; duck attack/release follow the brief (150/300 ms).
 */
const duckChain = (voiceLabel: string, musicLabel: string, outLabel: string): string => {
  const sc =
    `sidechaincompress=threshold=${duckThreshold}:ratio=${duckRatio}:attack=${attackMs}:` +
    `release=${releaseMs}:makeup=1:level_sc=${duckLevelSc}`;
  if (flatRatio <= 1) return `[${musicLabel}][${voiceLabel}]${sc}[${outLabel}]`;
  return (
    `[${voiceLabel}]acompressor=threshold=${flatThreshold}:ratio=${flatRatio}:attack=${flatAttackMs}:` +
    `release=${flatReleaseMs}:makeup=1:knee=1[flat];[${musicLabel}][flat]${sc}[${outLabel}]`
  );
};
/**
 * Mix graph. music=true — voice + ducked music + effects; otherwise the former path with alimiter.
 */
const mixGraph = (withMusic: boolean, gainDb = 0, ceiling = CEILING): string =>
  withMusic
    ? `${voiceSplit};${legs.join(';')};${sfxBus};${musicLeg};${duckChain('vsc', 'mpre', 'md')};` +
      `[v][md][sfx]amix=inputs=3:normalize=0:duration=first,volume=${gainDb}dB[m]`
    : `${voice};${legs.join(';')};[v]${events.map((_, i) => `[e${i}]`).join('')}` +
      `amix=inputs=${events.length + 1}:normalize=0:duration=first,volume=${gainDb}dB,alimiter=limit=${ceiling}:level=disabled[m]`;
const loudness = (graph: string): number => {
  const r = ffLog([
    ...inputs,
    '-filter_complex',
    `${graph};[m]ebur128=peak=true[x]`,
    '-map',
    '[x]',
    '-f',
    'null',
    '-',
  ]);
  const all = [...r.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  const last = all.at(-1)?.[1];
  if (last === undefined) throw new Error('sfx-mix: ebur128 не сообщил громкость I');
  return Number(last);
};
const truePeak = (file: string): number => {
  const r = ffLog([
    '-i',
    file,
    '-filter_complex',
    '[0:a]ebur128=peak=true[x]',
    '-map',
    '[x]',
    '-f',
    'null',
    '-',
  ]);
  const all = [...r.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)];
  const last = all.at(-1)?.[1];
  if (last === undefined) throw new Error('sfx-mix: ebur128 не сообщил Peak в dBFS');
  return Number(last);
};

/** Stems for evidence and the duck measurement (not included in the gate report). */
const writeStems = (): void => {
  if (!stemsDir) return;
  mkdirSync(stemsDir, { recursive: true });
  const pcm = ['-c:a', 'pcm_s24le'];
  ff([...inputs, '-filter_complex', voice, '-map', '[v]', ...pcm, join(stemsDir, 'voice.wav')]);
  ff([
    ...inputs,
    '-filter_complex',
    `${legs.join(';')};${sfxBus}`,
    '-map',
    '[sfx]',
    ...pcm,
    join(stemsDir, 'sfx.wav'),
  ]);
  if (!music) return;
  ff([
    ...inputs,
    '-filter_complex',
    `${voice};${musicLeg};[mpre]asplit=2[m1][m2];${duckChain('v', 'm2', 'md')}`,
    '-map',
    '[m1]',
    ...pcm,
    join(stemsDir, 'music.wav'),
    '-map',
    '[md]',
    ...pcm,
    join(stemsDir, 'music-ducked.wav'),
  ]);
};

const noMusicFlow = (): number => {
  const gain = targetLufs - loudness(mixGraph(false));
  writeStems();
  for (let ceiling = CEILING, tries = 0; ; ceiling *= 0.97, tries++) {
    ff([
      ...inputs,
      '-filter_complex',
      mixGraph(false, gain, ceiling),
      '-map',
      '0:v',
      '-map',
      '[m]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      out,
    ]);
    if (truePeak(out) <= targetTp - 0.05 || tries >= 5) break;
  }
  return gain;
};
const loudnormFirstPass = (): Record<string, string> => {
  const l1 = ffLog([
    ...inputs,
    '-filter_complex',
    `${mixGraph(true)};[m]loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=11:print_format=json[x]`,
    '-map',
    '[x]',
    '-f',
    'null',
    '-',
  ]);
  writeFileSync(`${out}.loudnorm-pass1.log`, l1);
  if (!l1.includes('{')) throw new Error(`loudnorm проход 1 без замера:\n${l1.slice(-1500)}`);
  const measured = parseAs(
    l1.slice(l1.indexOf('{'), l1.lastIndexOf('}') + 1),
    isStrings,
    'замер loudnorm',
  );
  writeFileSync(`${out}.loudnorm.json`, JSON.stringify(measured, null, 1) + '\n');
  return measured;
};

// the loudnorm linear pass does not know about AAC overshoot: after the codec true peak is ~0.2 dB above target.
// The remainder is trimmed by the alimiter (not a global trim: a trim pushes I below target), repeating the export
// until the MP4 fits within TP (as in the path without music).
const limiterPass = (ln: string): { ceilDb: number; outTp: number } => {
  let ceilDb = targetTp;
  let outTp: number;
  for (let tries = 0; ; tries++) {
    const lim = `alimiter=limit=${(10 ** (ceilDb / 20)).toFixed(6)}:level=disabled`;
    ff([
      ...inputs,
      '-filter_complex',
      `${mixGraph(true)};[m]${ln},aresample=48000,${lim}[x]`,
      '-map',
      '0:v',
      '-map',
      '[x]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      out,
    ]);
    outTp = truePeak(out);
    if (outTp <= targetTp - 0.05 || tries >= 4) break;
    ceilDb -= outTp - targetTp + 0.1;
  }
  return { ceilDb, outTp };
};

const duckReport = {
  attackMs,
  releaseMs,
  threshold: duckThreshold,
  ratio: duckRatio,
  levelSc: duckLevelSc,
  flat: {
    ratio: flatRatio,
    threshold: flatThreshold,
    attackMs: flatAttackMs,
    releaseMs: flatReleaseMs,
  },
};

const musicReportOf = (
  measured: Record<string, string>,
  ceilDb: number,
  outTp: number,
): Record<string, unknown> => ({
  file: music.split('/').pop(),
  offsetS: musicOffset,
  gainDb: musicGain,
  fadeS: musicFade,
  loudnorm: {
    I: targetLufs,
    TP: targetTp,
    measured_input_i: Number(measured.input_i),
    measured_input_tp: Number(measured.input_tp),
    measured_input_lra: Number(measured.input_lra),
  },
  limiterMarginDb: Number((targetTp - ceilDb).toFixed(2)),
  limiterCeilDb: Number(ceilDb.toFixed(2)),
  truePeakDbFS: Number(outTp.toFixed(2)),
  duck: duckReport,
});

const withMusicFlow = (): { gain: number; musicReport: Record<string, unknown> } => {
  writeStems();
  const measured = loudnormFirstPass();
  const gain = targetLufs - Number(measured.input_i);
  const ln =
    `loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=11:linear=true:` +
    `measured_I=${String(measured.input_i)}:measured_TP=${String(measured.input_tp)}:measured_LRA=${String(measured.input_lra)}:` +
    `measured_thresh=${String(measured.input_thresh)}:offset=${String(measured.target_offset)}:print_format=summary`;
  const { ceilDb, outTp } = limiterPass(ln);
  return { gain, musicReport: musicReportOf(measured, ceilDb, outTp) };
};
const { gain, musicReport } = music ? withMusicFlow() : { gain: noMusicFlow(), musicReport: {} };

const sfxPeaks = { ...PEAK_DB };
writeFileSync(
  `${out}.sfx.json`,
  JSON.stringify(
    {
      voicePeakDb: voicePeak,
      gainDb: Number(gain.toFixed(2)),
      targetLufs,
      targetTp,
      sfxGainDb: sfxGain,
      sfxPeakDb: sfxPeaks,
      events,
      music: music ? musicReport : undefined,
      stems: stemsDir || undefined,
    },
    null,
    1,
  ) + '\n',
);
console.log(
  `sfx-mix: ${events.length} событий${music ? `, музыка ${musicOffset} с` : ''}, мастер ${gain >= 0 ? '+' : ''}${gain.toFixed(1)} дБ → ${out}`,
);
