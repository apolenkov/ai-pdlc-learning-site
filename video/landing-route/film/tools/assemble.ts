// Final landing video assembly: scene renders (tools/scene.ts N render) + scene voice per scenes.json
// node tools/assemble.ts from the film dir; output — renders/final/
// Video: scenes concatenated without re-encoding into a 1080p master, web — 1280×720, CRF 30
// Audio: each scene's voice padded with silence to scene duration, then loudnorm −16 LUFS in two passes and a limiter
// −5.2 dBFS before AAC encoding. Gates: frame count = sum of scenes × 30, both tracks same length, decode without errors,
// −16 ± 0.5 LUFS, true peak ≤ −4.5 dBTP on the finished file. Poster — frame 0 of the web version, webp 1280×720
import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function run(
  command: string,
  args: string[],
  mode: 'capture' | 'both' | 'inherit' = 'inherit',
): string {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: [
      'inherit',
      mode === 'inherit' ? 'inherit' : 'pipe',
      mode === 'both' ? 'pipe' : 'inherit',
    ],
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit('code' in result.error && result.error.code === 'ENOENT' ? 127 : 126);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
  return ((result.stdout ?? '') + (result.stderr ?? '')).replace(/\n+$/u, '');
}

function fields(log: string, key: string): string[] {
  return log
    .split('\n')
    .filter((line) => line.includes('"' + key + '"'))
    .map((line) => line.split('"')[3] ?? '');
}
function checkLoudness(log: string): void {
  const i = fields(log, 'input_i').at(-1) ?? '';
  const tp = fields(log, 'input_tp').at(-1) ?? '';
  console.log(`loudness ${i} LUFS, true peak ${tp} dBTP`);
  if (Number(i) < -16.5 || Number(i) > -15.5 || Number(tp) > -4.5) {
    console.log('СТОП: громкость или пик вне нормы');
    process.exit(1);
  }
}

const film = resolve(import.meta.dirname, '..');
const out = film + '/renders/final';
const vo = film + '/assets/vo';
const data: unknown = JSON.parse(readFileSync(film + '/scenes.json', 'utf8'));
if (!Array.isArray(data)) fail('Invalid scenes.json');
const scenes = data.map((scene: unknown, index: number) => {
  if (
    !scene ||
    typeof scene !== 'object' ||
    !('duration' in scene) ||
    typeof scene.duration !== 'number'
  )
    fail('Invalid scene duration');
  const nn = String(index + 1).padStart(2, '0');
  return {
    nn,
    duration: scene.duration,
    video: film + '/renders/scene-' + nn + '.mp4',
    voice: vo + '/scene-' + nn + '.mp3',
  };
});
for (const { nn, video, voice } of scenes) {
  if (!statSync(video, { throwIfNoEntry: false })?.isFile()) fail('нет рендера сцены ' + nn);
  if (!statSync(voice, { throwIfNoEntry: false })?.isFile()) fail('нет голоса сцены ' + nn);
}
// Check every scene separately: duration errors can compensate each other
for (const { nn, duration } of scenes) {
  const want = Math.round(duration * 30);
  const got = run(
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
      `${film}/renders/scene-${nn}.mp4`,
    ],
    'capture',
  );
  if (got !== String(want)) fail(`СТОП: сцена ${nn} — ${got} кадров, ждём ${want}`);
  const dur = run(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v',
      '-show_entries',
      'stream=duration',
      '-of',
      'csv=p=0',
      `${film}/renders/scene-${nn}.mp4`,
    ],
    'capture',
  );
  const durSeconds = Number(dur);
  if (!Number.isFinite(durSeconds) || Math.abs(durSeconds - want / 30) >= 0.02)
    fail(`СТОП: сцена ${nn} длится ${dur} с, ждём ${want / 30} с`);
}
const alignments = readdirSync(vo).filter(
  (name) => name.startsWith('scene-') && name.endsWith('.alignment.json'),
);
for (const name of alignments) {
  if (/"estimate": *true/u.test(readFileSync(vo + '/' + name, 'utf8')))
    fail('СТОП: разметка слов оценочная, голоса нет');
}
mkdirSync(out, { recursive: true });
const total = scenes.reduce((sum, s) => sum + s.duration, 0).toFixed(3);
const expected = scenes.reduce((sum, s) => sum + Math.round(s.duration * 30), 0);
writeFileSync(out + '/list.txt', '');
for (const { nn, video } of scenes) {
  copyFileSync(video, out + '/v-' + nn + '.mp4');
  appendFileSync(out + '/list.txt', `file 'v-${nn}.mp4'\n`);
}
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  `${out}/list.txt`,
  '-an',
  '-c',
  'copy',
  `${out}/video.mp4`,
]);
const inputs = scenes.flatMap((s) => ['-i', s.voice]);
const filt = scenes
  .map(
    ({ duration }, i) =>
      `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${duration},asetpts=N/SR/TB[a${i + 1}];`,
  )
  .join('');
const cat = scenes.map((_, i) => `[a${i + 1}]`).join('');
const count = scenes.length;
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  ...inputs,
  '-filter_complex',
  `${filt}${cat}concat=n=${count}:v=0:a=1[o]`,
  '-map',
  '[o]',
  '-t',
  total,
  '-c:a',
  'pcm_s16le',
  `${out}/voice.wav`,
]);
// Two loudnorm passes: measure, then linear normalization by the measurement
const measurement = run(
  'ffmpeg',
  [
    '-hide_banner',
    '-i',
    `${out}/voice.wav`,
    '-af',
    'loudnorm=I=-16:TP=-5.5:LRA=11:print_format=json',
    '-f',
    'null',
    '-',
  ],
  'both',
);
function measured(key: string): string {
  return fields(measurement, key).join('\n');
}
const mi = measured('input_i');
const mtp = measured('input_tp');
const mlra = measured('input_lra');
const mth = measured('input_thresh');
const moff = measured('target_offset');
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  `${out}/voice.wav`,
  '-af',
  `loudnorm=I=-16:TP=-5.5:LRA=11:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mth}:offset=${moff}:linear=true,alimiter=limit=0.5495:attack=2:release=50:level=disabled`,
  '-t',
  total,
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-ar',
  '48000',
  '-ac',
  '2',
  `${out}/audio.m4a`,
]);
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  `${out}/video.mp4`,
  '-i',
  `${out}/audio.m4a`,
  '-map',
  '0:v',
  '-map',
  '1:a',
  '-c',
  'copy',
  '-movflags',
  '+faststart',
  '-t',
  total,
  `${out}/landing-route-1080p.mp4`,
]);
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  `${out}/landing-route-1080p.mp4`,
  '-vf',
  'scale=1280:720:flags=lanczos',
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-crf',
  '30',
  '-profile:v',
  'high',
  '-level',
  '3.1',
  '-pix_fmt',
  'yuv420p',
  '-r',
  '30',
  '-c:a',
  'copy',
  '-movflags',
  '+faststart',
  `${out}/landing-route-720p.mp4`,
]);
const web = out + '/landing-route-720p.mp4';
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
    web,
  ],
  'capture',
);
const vdur = run(
  'ffprobe',
  [
    '-v',
    'error',
    '-select_streams',
    'v',
    '-show_entries',
    'stream=duration',
    '-of',
    'csv=p=0',
    web,
  ],
  'capture',
);
const adur = run(
  'ffprobe',
  [
    '-v',
    'error',
    '-select_streams',
    'a',
    '-show_entries',
    'stream=duration',
    '-of',
    'csv=p=0',
    web,
  ],
  'capture',
);
console.log(
  `frames ${frames} (ждём ${expected}), video ${vdur} s, audio ${adur} s, scenes ${total} s`,
);
if (frames !== String(expected)) fail('СТОП: число кадров');
if (![vdur, adur].every((d) => Math.abs(Number(d) - Number(total)) < 0.05))
  fail('СТОП: длина дорожек');
run('ffmpeg', ['-v', 'error', '-xerror', '-i', web, '-f', 'null', '-']);
console.log('decode: ok');
checkLoudness(
  run(
    'ffmpeg',
    ['-hide_banner', '-i', web, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
    'both',
  ),
);
run('ffmpeg', ['-v', 'error', '-y', '-i', web, '-frames:v', '1', `${out}/poster.png`]);
run('cwebp', ['-quiet', '-q', '80', `${out}/poster.png`, '-o', `${out}/landing-route-poster.webp`]);
run('shasum', [
  '-a',
  '256',
  `${out}/landing-route-1080p.mp4`,
  web,
  `${out}/landing-route-poster.webp`,
]);
