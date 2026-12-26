#!/usr/bin/env node
// Reel stem mixdown: quiet bed under the voice with ducking, master −16 LUFS / ≤ −1.5 dBTP.
//   node video/_shared/tools/audio/mix-ducked.ts \
// --voice <voice.wav> --sfx <sfx.wav> --bed <bed.wav> --video <reel with picture.mp4> --out <output.mp4> [--stems <dir>] [--tp -4.5] [--duck-attack 100]
// voice.wav and sfx.wav are stems from sfx-mix.ts --stems, bed.wav is the bed (−35 LUFS, sources outside Git,
// see video/_shared/music/credits.txt). The picture is copied (`-c:v copy`), audio is AAC 192k.
// Ducking is the v3.3 chain (video/_shared/tools/sfx/sfx-mix.ts): the sidechain voice is first leveled by acompressor, so ducking depth
// does not drift with word loudness; depth does not depend on the music level, only on the voice.
// Per-word duck measurement and receipt: duck.ts → video/_shared/tools/sfx/sfx-gate.ts --music --duck. With --stems the script writes
// four stems (voice, sfx, music, music-ducked) for measurement.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { isStrings, parseAs } from '../../json-guards.ts';

const TARGET_LUFS = -16;
const FLAT = 'acompressor=threshold=0.003:ratio=20:attack=5:release=60:makeup=1:knee=1';

const argv = process.argv.slice(2);
const attackAt = argv.indexOf('--duck-attack');
const attackMs = attackAt < 0 ? 150 : Number(argv[attackAt + 1]);
if (!Number.isFinite(attackMs) || attackMs < 1 || attackMs > 1000)
  throw new Error('--duck-attack must be between 1 and 1000 ms');
const DUCK = `sidechaincompress=threshold=0.000976563:ratio=1.5:attack=${attackMs}:release=300:makeup=1:level_sc=2.18`;
const tpAt = argv.indexOf('--tp');
const TARGET_TP = tpAt < 0 ? -1.5 : Number(argv[tpAt + 1]);
if (!Number.isFinite(TARGET_TP) || TARGET_TP >= 0)
  throw new Error('--tp must be a negative dBTP value');
const arg = (name: string): string => {
  const i = argv.indexOf(name);
  const value = i < 0 ? undefined : argv[i + 1];
  return value ? resolve(value) : '';
};
const [voice, sfx, bed, video, out] = ['--voice', '--sfx', '--bed', '--video', '--out'].map(arg);
const stems = arg('--stems');
if (!voice || !sfx || !bed || !video || !out)
  throw new Error(
    'usage: mix-ducked.ts --voice w --sfx w --bed w --video mp4 --out mp4 [--stems dir]',
  );

const ffmpeg = (args: string[]) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const ffLog = (args: string[]): string =>
  spawnSync('ffmpeg', ['-hide_banner', ...args], { encoding: 'utf8' }).stderr;
const dur = Number(
  execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video],
    { encoding: 'utf8' },
  ),
);

const inputs = ['-i', voice, '-i', sfx, '-i', bed, '-i', video];
const bedLeg = `[2:a]aformat=channel_layouts=stereo,aresample=48000,atrim=0:${dur},asetpts=PTS-STARTPTS[mpre]`;
const duck = (v: string, m: string, o: string) =>
  `[${v}]aformat=channel_layouts=stereo,${FLAT}[flat];[${m}][flat]${DUCK}[${o}]`;
const mix =
  `[0:a]aformat=channel_layouts=stereo,asplit=2[v][vsc];[1:a]aformat=channel_layouts=stereo[s];${bedLeg};` +
  `${duck('vsc', 'mpre', 'md')};[v][md][s]amix=inputs=3:normalize=0:duration=first[m]`;

if (stems) {
  mkdirSync(stems, { recursive: true });
  const pcm = ['-c:a', 'pcm_s24le'];
  copyFileSync(voice, join(stems, 'voice.wav'));
  copyFileSync(sfx, join(stems, 'sfx.wav'));
  ffmpeg([
    ...inputs,
    '-filter_complex',
    bedLeg,
    '-map',
    '[mpre]',
    ...pcm,
    join(stems, 'music.wav'),
  ]);
  ffmpeg([
    '-i',
    voice,
    '-i',
    sfx,
    '-i',
    bed,
    '-filter_complex',
    `${bedLeg};[0:a]aformat=channel_layouts=stereo[vv];${duck('vv', 'mpre', 'md')}`,
    '-map',
    '[md]',
    ...pcm,
    join(stems, 'music-ducked.wav'),
  ]);
}

// pass 1: measure; pass 2: linear loudnorm, the true-peak remainder after AAC is trimmed by a limiter
const ln = `loudnorm=I=${TARGET_LUFS}:TP=${TARGET_TP}:LRA=11`;
const l1 = ffLog([
  ...inputs,
  '-filter_complex',
  `${mix};[m]${ln}:print_format=json[x]`,
  '-map',
  '[x]',
  '-f',
  'null',
  '-',
]);
if (!l1.includes('{')) throw new Error(`loudnorm проход 1 без замера:\n${l1.slice(-1500)}`);
const m = parseAs(l1.slice(l1.indexOf('{'), l1.lastIndexOf('}') + 1), isStrings, 'замер loudnorm');
const pass2 =
  `${ln}:linear=true:measured_I=${String(m.input_i)}:measured_TP=${String(m.input_tp)}:measured_LRA=${String(m.input_lra)}:` +
  `measured_thresh=${String(m.input_thresh)}:offset=${String(m.target_offset)}:print_format=summary`;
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
  const last = [...r.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].at(-1)?.[1];
  if (last === undefined) throw new Error('ebur128 не сообщил Peak в dBFS');
  return Number(last);
};
const encodeTilTruePeak = (startCeilDb: number): number => {
  let ceilDb = startCeilDb;
  let finalTp: number;
  for (let tries = 0; ; tries++) {
    const lim = `alimiter=limit=${(10 ** (ceilDb / 20)).toFixed(6)}:level=disabled`;
    ffmpeg([
      ...inputs,
      '-filter_complex',
      `${mix};[m]${pass2},aresample=48000,${lim}[x]`,
      '-map',
      '3:v',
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
    finalTp = truePeak(out);
    if (finalTp <= TARGET_TP - 0.05 || tries >= 4) {
      console.log(`mix-ducked: ${out}, true peak ${finalTp} dBTP, лимитер ${ceilDb.toFixed(2)} дБ`);
      return finalTp;
    }
    ceilDb -= finalTp - TARGET_TP + 0.1;
  }
};
const finalTp = encodeTilTruePeak(TARGET_TP);
if (finalTp > TARGET_TP)
  throw new Error(`mix-ducked: encoded true peak ${finalTp} exceeds ${TARGET_TP}`);
writeFileSync(`${out}.loudnorm.json`, JSON.stringify(m, null, 1) + '\n');
