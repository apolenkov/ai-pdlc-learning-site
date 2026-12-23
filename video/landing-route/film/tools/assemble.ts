// Films after the render: node tools/assemble.ts, output in renders/final/.
// The picture of renders/picture.mp4 goes in as it is under each voice (1080p films of the course edition); the web
// versions are 1280×720, CRF 30. Voices are placed by scenes.json and padded with silence, then loudnorm −16 LUFS in
// two passes and a limiter −5.2 dBFS before AAC. Gates on every file: frame count = sum of scenes × 30, both tracks
// of the same length, decode without errors, −16 ± 0.5 LUFS, true peak ≤ −4.5 dBTP.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Scene {
  readonly n: number;
  readonly duration: number;
}

const FPS = 30;
const LOUDNESS = 'loudnorm=I=-16:TP=-5.5:LRA=11';
const LIMITER = 'alimiter=limit=0.5495:attack=2:release=50:level=disabled';
const film = resolve(import.meta.dirname, '..');
const out = resolve(film, 'renders/final');
const picture = resolve(film, 'renders/picture.mp4');
const VOICES = [
  { dir: 'vo', full: 'landing-route-1080p.mp4', web: 'landing-route-720p.mp4' },
  { dir: 'vo-en', full: 'landing-route-1080p.en.mp4', web: 'landing-route-720p.en.mp4' },
] as const;

const scenes = (JSON.parse as (text: string) => Scene[])(
  readFileSync(resolve(film, 'scenes.json'), 'utf8'),
);
const total = scenes.reduce((sum, { duration }) => sum + duration, 0);
const length = total.toFixed(3);

const run = (command: string, args: readonly string[]): { stdout: string; stderr: string } => {
  const { status, stdout, stderr, error } = spawnSync(command, args, { encoding: 'utf8' });
  if (error) throw error;
  if (status !== 0) throw new Error(`${command} exit ${String(status)}: ${stderr.trim()}`);
  return { stdout: stdout.trim(), stderr };
};
const ffmpeg = (...args: string[]): string => run('ffmpeg', ['-hide_banner', '-y', ...args]).stderr;

type Loudness = Readonly<
  Record<'input_i' | 'input_tp' | 'input_lra' | 'input_thresh' | 'target_offset', string>
>;
const loudness = (log: string): Loudness => {
  const json = /\{[^{}]*"target_offset"[^{}]*\}/u.exec(log)?.[0];
  if (json === undefined) throw new Error('ffmpeg did not measure the loudness');
  return (JSON.parse as (text: string) => Loudness)(json);
};

const stream = (path: string, kind: 'v' | 'a', entry: string): number =>
  Number(
    run('ffprobe', [
      ...['-v', 'error', '-select_streams', kind, '-count_frames'],
      ...['-show_entries', `stream=${entry}`, '-of', 'csv=p=0', path],
    ]).stdout,
  );
const checkPicture = (path: string): void => {
  const frames = stream(path, 'v', 'nb_read_frames');
  const expected = Math.round(total * FPS);
  if (frames !== expected)
    throw new Error(`${path}: ${String(frames)} frames, expected ${String(expected)}`);
};
const checkFilm = (path: string): void => {
  checkPicture(path);
  for (const kind of ['v', 'a'] as const) {
    const seconds = stream(path, kind, 'duration');
    if (Math.abs(seconds - total) >= 0.05)
      throw new Error(`${path}: track ${kind} lasts ${String(seconds)} s, expected ${length} s`);
  }
  ffmpeg('-xerror', '-i', path, '-f', 'null', '-');
  const log = ffmpeg('-i', path, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-');
  const { input_i: level, input_tp: peak } = loudness(log);
  process.stdout.write(`${path}: ${length} s, ${level} LUFS, true peak ${peak} dBTP\n`);
  if (!(Math.abs(Number(level) + 16) <= 0.5 && Number(peak) <= -4.5))
    throw new Error(`${path}: loudness or peak is out of range`);
};

/** All scenes of one voice on a single track as long as the film. */
const voiceTrack = (dir: string, output: string): void => {
  const voices = scenes.map(({ n }) => resolve(film, 'assets', dir, `scene-0${String(n)}.mp3`));
  const missing = voices.filter((path) => !existsSync(path));
  if (missing.length > 0) throw new Error(`No voice: ${missing.join(', ')}`);
  const padded = scenes.map(
    ({ duration }, i) =>
      `[${String(i)}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${String(duration)},asetpts=N/SR/TB[a${String(i)}]`,
  );
  const joined = `${scenes.map((_, i) => `[a${String(i)}]`).join('')}concat=n=${String(scenes.length)}:v=0:a=1[voice]`;
  ffmpeg(
    ...voices.flatMap((path) => ['-i', path]),
    ...['-filter_complex', [...padded, joined].join(';'), '-map', '[voice]'],
    ...['-t', length, '-c:a', 'pcm_s16le', output],
  );
};

checkPicture(picture);
mkdirSync(out, { recursive: true });
for (const { dir, full, web } of VOICES) {
  const track = resolve(out, `${dir}.wav`);
  const film1080 = resolve(out, full);
  const film720 = resolve(out, web);
  voiceTrack(dir, track);
  const m = loudness(
    ffmpeg('-i', track, '-af', `${LOUDNESS}:print_format=json`, '-f', 'null', '-'),
  );
  const measured = [
    `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}`,
    `measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
  ].join(':');
  ffmpeg(
    ...['-i', picture, '-i', track, '-map', '0:v', '-map', '1:a', '-c:v', 'copy'],
    ...['-af', `${LOUDNESS}:${measured},${LIMITER}`, '-c:a', 'aac', '-b:a', '160k'],
    ...['-ar', '48000', '-ac', '2', '-t', length, '-map_metadata', '-1'],
    ...['-movflags', '+faststart', film1080],
  );
  ffmpeg(
    ...['-i', film1080, '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264'],
    ...['-preset', 'slow', '-crf', '30', '-profile:v', 'high', '-level', '3.1'],
    ...['-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'copy'],
    ...['-movflags', '+faststart', film720],
  );
  checkFilm(film1080);
  checkFilm(film720);
}
