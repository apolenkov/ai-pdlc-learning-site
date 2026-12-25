#!/usr/bin/env node
// "Voice only" audio for block-p4: no music and no SFX.
// Pilot method r2 (PASS2-EXACT.json, kept by the maintainer outside Git), values are p4-specific:
// the voice bus is rebuilt from assets/vo/scene-*.mp3 by scene starts in scenes.json
// (anullsrc for the whole film length, adelay in 48 kHz samples, amix normalize=0); the voice offset in the bare HyperFrames
// render versus the plan was measured by cross-correlation and equals 0, so the delay = scene start × 48000;
// loudnorm in two passes I=-16 TP=-2.5 LRA=11 (the second with measured values, linear=true);
// AAC 128k 48 kHz mono, video copied, +faststart; no fades except FADE_IN.
// FADE_IN (W3b P3-2 review): blocks 3 and 4 start with speech from the first sample — 10 ms afade at the start only for them.
//
// node tools/voice-only.ts renders/block-p4.raw.mp4 renders/block-p4.mp4 # two ffmpeg passes, writes tools/voice-only.json
// node tools/voice-only.ts --selftest # plan only: delays, length, fades, no ffmpeg
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string, reviver?: (key: string, value: T) => T): T;
};
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SR = 48000;
export const LOUDNORM = { I: -16, TP: -2.5, LRA: 11 };
export const FADE_IN: Record<string, number> = { 3: 0.01, 4: 0.01 };
const HEAD =
  JSON.parse<{ headSeconds?: number }>(readFileSync(`${root}/tools/vo-tail-plan.json`, 'utf8'))
    .headSeconds ?? 0; // authored film head 0.1 s

interface Scene {
  n: number | string;
  overlay?: boolean;
  duration: number;
  audioDuration?: number;
}
interface Voice {
  scene: string;
  file: string;
  delaySamples: number;
  fadeIn: number;
}
interface Plan {
  totalSamples: number;
  voices: Voice[];
}
export function plan(scenes: Scene[]): Plan {
  const list = scenes.filter((s) => !s.overlay);
  let start = HEAD;
  const voices = list.map((s) => {
    const v = {
      scene: String(s.n),
      file: `assets/vo/scene-${s.n}.mp3`,
      delaySamples: Math.round(start * SR),
      fadeIn: FADE_IN[s.n] ?? 0,
    };
    start += s.duration;
    return v;
  });
  return { totalSamples: Math.round(start * SR), voices };
}

export function filtergraph(p: Plan): string {
  const branches = p.voices.map(
    (v, i) =>
      `[${i + 1}:a:0]asetpts=PTS-STARTPTS,aresample=${SR},aformat=sample_fmts=fltp:sample_rates=${SR}:channel_layouts=mono${v.fadeIn ? `,afade=t=in:st=0:d=${v.fadeIn}` : ''},adelay=delays=${v.delaySamples}S:all=1[vo${i + 1}]`,
  );
  return `anullsrc=r=${SR}:cl=mono,atrim=end_sample=${p.totalSamples},asetpts=PTS-STARTPTS[base];${branches.join(';')};[base]${p.voices.map((_, i) => `[vo${i + 1}]`).join('')}amix=inputs=${p.voices.length + 1}:duration=first:dropout_transition=0:normalize=0[voicebus]`;
}

const scenes: Scene[] = JSON.parse(readFileSync(`${root}/scenes.json`, 'utf8'));
const p = plan(scenes);
const fail: (m: string) => never = (m: string) => {
  throw new Error(`voice-only: ${m}`);
};
// Plan self-check: scenes do not overlap, delays grow, a scene's voice ends before the next scene starts, fades only on 3 and 4.
const film = scenes.filter((s) => !s.overlay);
p.voices.forEach((v, i) => {
  const prev = p.voices[i - 1];
  if (i && prev !== undefined && v.delaySamples <= prev.delaySamples)
    fail(`задержка сцены ${v.scene} не растёт`);
  const sceneRow = film[i] ?? fail(`нет сцены ${v.scene} в scenes.json`);
  const audio = sceneRow.audioDuration ?? 0;
  const nextScene = p.voices[i + 1];
  const next = nextScene === undefined ? p.totalSamples : nextScene.delaySamples;
  if (v.delaySamples + Math.round(audio * SR) > next)
    fail(`голос сцены ${v.scene} заходит на следующую`);
});
if (
  p.voices
    .filter((v) => v.fadeIn)
    .map((v) => v.scene)
    .join(',') !== '3,4'
)
  fail('фейд в начале только у сцен 3 и 4');
if (process.argv.includes('--selftest')) {
  console.log(
    `voice-only: ok, сцен ${p.voices.length}, ${p.totalSamples} сэмплов (${p.totalSamples / SR} с), фейд: 3, 4`,
  );
  process.exit(0);
}

const [src, out] = process.argv.slice(2).map((x) => resolve(x));
if (!src || !out) fail('usage: voice-only.ts <raw.mp4> <out.mp4>');
if (existsSync(out)) fail(`${out} уже есть: удалите его сами, скрипт не перезаписывает`);
const inputs = ['-i', src, ...p.voices.flatMap((v) => ['-i', `${root}/${v.file}`])];
const graph = filtergraph(p);
const LN = `loudnorm=I=${LOUDNORM.I}:TP=${LOUDNORM.TP}:LRA=${LOUDNORM.LRA}:dual_mono=false`;
interface LoudnormJson {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
  output_i: string;
  output_tp: string;
  normalization_type: string;
}
const json = (stderr: string): LoudnormJson =>
  JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));

const argv1 = [
  '-nostdin',
  '-hide_banner',
  ...inputs,
  '-filter_complex',
  `${graph};[voicebus]${LN}:print_format=json[aout]`,
  '-map',
  '[aout]',
  '-f',
  'null',
  '-',
];
const p1 = spawnSync('ffmpeg', argv1, { encoding: 'utf8', maxBuffer: 1 << 26 });
if (p1.status !== 0) fail(p1.stderr.slice(-2000));
const m = json(p1.stderr);
const measured = `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`;
const argv2 = [
  '-n',
  '-nostdin',
  '-hide_banner',
  ...inputs,
  '-filter_complex',
  `${graph};[voicebus]${LN}:${measured}:linear=true:print_format=json,aresample=${SR}[aout]`,
  '-map',
  '0:v:0',
  '-map',
  '[aout]',
  '-map_metadata',
  '0',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '128k',
  '-ar:a',
  String(SR),
  '-ac:a',
  '1',
  '-movflags',
  '+faststart',
  out,
];
const p2 = spawnSync('ffmpeg', argv2, { encoding: 'utf8', maxBuffer: 1 << 26 });
if (p2.status !== 0) fail(p2.stderr.slice(-2000));
const r = json(p2.stderr);
const rel = (x: string) => x.replace(`${root}/`, '');
writeFileSync(
  `${root}/tools/voice-only.json`,
  `${JSON.stringify({ method: 'Pilot r2: two-pass loudnorm, voice only, no music, no SFX', loudnorm: LOUDNORM, sampleRate: SR, ...p, pass1: m, pass2: r, argv1: argv1.map(rel), argv2: argv2.map(rel) }, null, 1)}\n`,
);
console.log(
  `pass1 I ${m.input_i} TP ${m.input_tp} LRA ${m.input_lra}; pass2 I ${r.output_i} TP ${r.output_tp} (${r.normalization_type})`,
);
console.log(
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration:stream=codec_name,sample_rate,channels',
      '-of',
      'compact',
      out,
    ],
    { encoding: 'utf8' },
  ).trim(),
);
