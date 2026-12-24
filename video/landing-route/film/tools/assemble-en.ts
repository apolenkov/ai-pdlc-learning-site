// Assemble the English voice track over the published video.
//   node tools/assemble-en.ts
import { spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function run(command: string, args: string[], mode = 'inherit'): string {
  const fd = mode === 'inherit' || mode === 'capture' ? undefined : openSync(mode, 'w');
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: ['inherit', mode === 'capture' ? 'pipe' : 'inherit', fd ?? 'inherit'],
  });
  if (fd !== undefined) closeSync(fd);
  if (result.error) {
    console.error(result.error.message);
    process.exit('code' in result.error && result.error.code === 'ENOENT' ? 127 : 126);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
  return (result.stdout ?? '').replace(/\n+$/u, '');
}

const film = resolve(import.meta.dirname, '..');
const root = resolve(film, '..');
const work = film + '/renders/en';
const original = root + '/../../docs/pages/sdlc-development/guides/assets/video/landing-route.mp4';
const output = root + '/landing-route.en.mp4';
mkdirSync(work, { recursive: true });
if (!statSync(original, { throwIfNoEntry: false })?.isFile())
  fail('Missing published source video');
if (existsSync(output)) fail('English output already exists');
const sha = run('shasum', ['-a', '256', original], 'capture').trim().split(/\s+/u)[0];
if (sha !== '66a4c034c19971b9f518c3f6d87149d875ca4bb4f6b5f862e4850c9a989888a4')
  fail('Source video does not match landing manifest');

function report(file: string, message: string) {
  const block = readFileSync(file, 'utf8')
    .match(/\{[^{}]*"input_i"[^{}]*\}/gu)
    ?.at(-1);
  if (!block) fail(message);
  const values: unknown = JSON.parse(block);
  if (!values || typeof values !== 'object') fail(message);
  return (key: string): string | number => {
    const value: unknown = Object.getOwnPropertyDescriptor(values, key)?.value;
    if (typeof value !== 'string' && typeof value !== 'number') fail(message);
    return value;
  };
}
run('ffmpeg', [
  '-hide_banner',
  '-v',
  'error',
  '-y',
  '-i',
  `${film}/assets/vo-en/scene-01.mp3`,
  '-i',
  `${film}/assets/vo-en/scene-02.mp3`,
  '-i',
  `${film}/assets/vo-en/scene-03.mp3`,
  '-i',
  `${film}/assets/vo-en/scene-04.mp3`,
  '-i',
  `${film}/assets/vo-en/scene-05.mp3`,
  '-filter_complex',
  '[0:a]aresample=48000,aformat=channel_layouts=stereo,adelay=2000|2000,apad,atrim=0:12.5,asetpts=N/SR/TB[a0];[1:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:22.9,asetpts=N/SR/TB[a1];[2:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:14.9,asetpts=N/SR/TB[a2];[3:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:8.6,asetpts=N/SR/TB[a3];[4:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:11.7,asetpts=N/SR/TB[a4];[a0][a1][a2][a3][a4]concat=n=5:v=0:a=1,atrim=0:70.6,asetpts=N/SR/TB[out]',
  '-map',
  '[out]',
  '-c:a',
  'pcm_s16le',
  '-ar',
  '48000',
  '-ac',
  '2',
  `${work}/voice.wav`,
]);
const measurement = work + '/loudnorm-measurement.json';
run(
  'ffmpeg',
  [
    '-hide_banner',
    '-i',
    `${work}/voice.wav`,
    '-af',
    'loudnorm=I=-16:TP=-5.5:LRA=11:print_format=json',
    '-f',
    'null',
    '-',
  ],
  measurement,
);
const read = report(measurement, 'Could not read loudness measurement');
const keys = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'];
const pairs = keys.map((key) => JSON.stringify(key) + ': ' + JSON.stringify(read(key)));
writeFileSync(work + '/loudnorm-values.json', '{' + pairs.join(', ') + '}');
const mi = read('input_i');
const mtp = read('input_tp');
const mlra = read('input_lra');
const mth = read('input_thresh');
const moff = read('target_offset');
run('ffmpeg', [
  '-hide_banner',
  '-v',
  'error',
  '-y',
  '-i',
  `${work}/voice.wav`,
  '-af',
  `loudnorm=I=-16:TP=-5.5:LRA=11:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mth}:offset=${moff}:linear=true,alimiter=limit=0.531:attack=2:release=50:level=disabled`,
  '-t',
  '70.6',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-ar',
  '48000',
  '-ac',
  '2',
  `${work}/voice.m4a`,
]);
run('ffmpeg', [
  '-hide_banner',
  '-v',
  'error',
  '-y',
  '-i',
  original,
  '-i',
  `${work}/voice.m4a`,
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-map_metadata',
  '0',
  '-c:v',
  'copy',
  '-c:a',
  'copy',
  '-movflags',
  '+faststart',
  '-t',
  '70.6',
  output,
]);
const frames = run(
  'ffprobe',
  [
    '-v',
    'error',
    '-select_streams',
    'v',
    '-count_frames',
    '-show_entries',
    'stream=nb_read_frames',
    '-of',
    'csv=p=0',
    output,
  ],
  'capture',
);
const duration = run(
  'ffprobe',
  ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', output],
  'capture',
);
if (frames !== '2118') fail('Unexpected frame count: ' + frames);
const durationSeconds = Number(duration);
if (!Number.isFinite(durationSeconds) || Math.abs(durationSeconds - 70.6) > 0.08)
  fail('Unexpected video duration: ' + duration);
run('ffmpeg', ['-hide_banner', '-v', 'error', '-xerror', '-i', output, '-f', 'null', '-']);
const finalLog = work + '/final-loudness.json';
run(
  'ffmpeg',
  ['-hide_banner', '-i', output, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
  finalLog,
);
const final = report(finalLog, 'Could not read final loudness');
const integrated = Number(final('input_i'));
const peak = Number(final('input_tp'));
console.log(`integrated loudness ${integrated.toFixed(2)} LUFS, true peak ${peak.toFixed(2)} dBTP`);
if (!(integrated >= -16.5 && integrated <= -15.5 && peak <= -4.5))
  fail('Final audio outside target loudness or peak');
run('shasum', ['-a', '256', output]);
console.log(`size ${statSync(output).size} bytes`);
