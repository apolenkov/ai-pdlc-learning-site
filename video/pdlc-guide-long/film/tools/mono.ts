#!/usr/bin/env node
// One AAC for both MP4s: stereo mix → mono (average of channels, without the default +3 dB downmix), loudnorm −16 LUFS, limiter, AAC 48 kHz 128 kbps.
// node tools/mono.ts <mix-stereo.mp4> <output.m4a>
// Mono at the same I is 3 dB louder than stereo with identical channels: the limiter clips the peaks; the ceiling is lowered while the true peak after AAC stays above −1.8 dB.
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const [src, out] = process.argv.slice(2).map((p) => resolve(p));
const MONO = 'pan=mono|c0=0.5*c0+0.5*c1';
const log = (args: string[]) =>
  spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' }).stderr;
const l1 = log([
  '-i',
  src!,
  '-vn',
  '-af',
  `${MONO},loudnorm=I=-16:TP=-2:LRA=11:print_format=json`,
  '-f',
  'null',
  '-',
]);
const m: Record<string, string> = JSON.parse(l1.slice(l1.indexOf('{'), l1.lastIndexOf('}') + 1));
const ln = `loudnorm=I=-16:TP=-2:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`;
const tp = (f: string) =>
  Number(
    [
      ...log([
        '-i',
        f,
        '-filter_complex',
        '[0:a]ebur128=peak=true[x]',
        '-map',
        '[x]',
        '-f',
        'null',
        '-',
      ]).matchAll(/Peak:\s+(-?[\d.]+) dBFS/g),
    ].at(-1)![1],
  );
let ceil = -2.4;
for (let i = 0; i < 6; i++) {
  const lim = `alimiter=limit=${(10 ** (ceil / 20)).toFixed(6)}:level=disabled`;
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    src!,
    '-vn',
    '-af',
    `${MONO},${ln},aresample=48000,${lim}`,
    '-ar',
    '48000',
    '-ac',
    '1',
    '-c:a',
    'aac',
    '-aac_coder',
    'fast',
    '-b:a',
    '128k',
    out!,
  ]);
  const p = tp(out!);
  console.log(
    `mono: потолок ${ceil.toFixed(2)} дБ → true peak ${p} dBTP; замер до: I ${m.input_i}, TP ${m.input_tp}`,
  );
  if (p <= -1.8) break;
  ceil -= p + 1.9;
}
