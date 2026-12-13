// TASK-911 (v6): new web cut of the overview film. Scenes 1–4 from the published 720p v5b (8045d033), scenes 5–6 fresh
// renders, sound = the v5b voice-only track with the removed sentence cut out of scene 5.
//   node assemble.ts <v5b web mp4> [film dir]      film dir defaults to the one this script lives in (../..)
// Inputs: <film>/renders/scene-05.mp4 and scene-06.mp4 (tools/scene.ts N render). Output: <film>/renders/v6-build/.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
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

const pub = process.argv[2];
if (!pub) fail('usage: node assemble.ts <v5b web mp4> [film dir]');
const film = resolve(process.argv[3] || resolve(import.meta.dirname, '../..'));
const out = film + '/renders/v6-build';
for (const file of [pub, film + '/renders/scene-05.mp4', film + '/renders/scene-06.mp4']) {
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) fail('нет входа: ' + file);
}
if (
  run('shasum', ['-a', '256', pub], 'capture').split(' ')[0] !==
  '8045d033de61641ee77b54b77aa073f9c9db75d2385ecd4ee52dade27283cb43'
)
  fail('не v5b: ' + pub);
mkdirSync(out, { recursive: true });
// Copy frames 0..1749, then encode from the last keyframe before scene 5.
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  pub,
  '-map',
  '0:v',
  '-c',
  'copy',
  '-frames:v',
  '1750',
  `${out}/head.mp4`,
]);
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-ss',
  '58.333333',
  '-i',
  pub,
  '-i',
  `${film}/renders/scene-05.mp4`,
  '-i',
  `${film}/renders/scene-06.mp4`,
  '-filter_complex',
  '[0:v]trim=start_frame=0:end_frame=173,setpts=PTS-STARTPTS[a];[1:v]scale=1280:720:flags=lanczos,fps=30,setsar=1,setpts=PTS-STARTPTS[b];[2:v]scale=1280:720:flags=lanczos,fps=30,setsar=1,setpts=PTS-STARTPTS[c];[a][b][c]concat=n=3:v=1:a=0[v]',
  '-map',
  '[v]',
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
  `${out}/tail.mp4`,
]);
writeFileSync(out + '/list.txt', "file 'head.mp4'\nfile 'tail.mp4'\n");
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
  '-c',
  'copy',
  `${out}/video.mp4`,
]);
// Cut 6.80..11.70 seconds after scene 5 starts at 64.1 s, with a 10 ms crossfade.
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  pub,
  '-filter_complex',
  '[0:a]atrim=0:70.90,asetpts=N/SR/TB[x];[0:a]atrim=75.80,asetpts=N/SR/TB[y];[x][y]acrossfade=d=0.01:c1=tri:c2=tri,alimiter=limit=0.5495:attack=2:release=50:level=disabled,apad=pad_dur=0.01[o]',
  '-map',
  '[o]',
  '-t',
  '87.3',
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
  '87.3',
  `${out}/landing-overview.mp4`,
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
    `${out}/landing-overview.mp4`,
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
    `${out}/landing-overview.mp4`,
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
    `${out}/landing-overview.mp4`,
  ],
  'capture',
);
console.log(`frames ${frames}, video ${vdur} s, audio ${adur} s`);
if (frames !== '2619' || vdur !== '87.300000' || adur !== '87.300000')
  fail('СТОП: ждали 2619 кадров и 87,3 с обеих дорожек');
run('ffmpeg', ['-v', 'error', '-xerror', '-i', `${out}/landing-overview.mp4`, '-f', 'null', '-']);
console.log('decode: ok');
checkLoudness(
  run(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      `${out}/landing-overview.mp4`,
      '-vn',
      '-af',
      'loudnorm=print_format=json',
      '-f',
      'null',
      '-',
    ],
    'both',
  ),
);
run('shasum', ['-a', '256', `${out}/landing-overview.mp4`]);
