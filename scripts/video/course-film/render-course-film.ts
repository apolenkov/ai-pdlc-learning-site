// Run from the repository root. Heavy phases take the shared render lane (skills/course-video/SKILL.md, step 4).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { basename, join, relative } from 'node:path';

import {
  labelReplacer,
  loadCourseMenu,
  parse,
  record,
  reloadedMap,
  rewriteGenerated,
  save,
} from './course-film-menu.ts';

interface Scene {
  n?: string | number;
  id?: string;
  duration: number;
  overlay?: boolean;
  tail?: boolean;
}
interface State {
  source: Record<string, string>;
  commands: string[];
  version?: string;
  checked?: boolean;
  checkedInputs?: string;
  rendered?: boolean;
}
const [block = '', phase = 'all'] = process.argv.slice(2);
/** Script, block and phase: nothing more. */
const MAX_ARGS = 4;
if (
  !/^block-[a-z0-9-]+$/u.test(block) ||
  !['all', 'prepare', 'check', 'render', 'report'].includes(phase) ||
  process.argv.length > MAX_ARGS
) {
  console.error(
    'Usage: node scripts/video/course-film/render-course-film.ts BLOCK [prepare|check|render|report|all]\nRun heavy phases under the shared render lane; set HYPERFRAMES_BIN and HYPERFRAMES_VERSION to an installed CLI.',
  );
  process.exit(1);
}
const root = process.cwd(),
  source = join(root, 'video', block, 'film');
const output = join(root, 'renders'),
  project = join(output, `${block}-project`);
const movie = join(output, `${block}.mp4`),
  frames = join(output, `${block}-frames`),
  report = join(output, `${block}-REPORT.md`);
const stateFile = join(project, 'render-state.json');
/** The scene that carries the frozen route map: its data is rewritten, its markup is not. */
const MAP_SCENE = 'compositions/scene-0m.html';
const stateShape = (value: unknown): value is State =>
  record(value) &&
  record(value.source) &&
  Object.values(value.source).every((v) => typeof v === 'string') &&
  (value.checkedInputs === undefined || typeof value.checkedInputs === 'string') &&
  Array.isArray(value.commands) &&
  value.commands.every((v: unknown) => typeof v === 'string');
const scene = (value: unknown): value is Scene =>
  record(value) &&
  typeof value.duration === 'number' &&
  Number.isFinite(value.duration) &&
  value.duration > 0 &&
  (value.overlay === undefined || typeof value.overlay === 'boolean') &&
  (value.tail === undefined || typeof value.tail === 'boolean');
const load = <T>(path: string, valid: (value: unknown) => value is T): T =>
  parse(readFileSync(path, 'utf8'), valid);
const scenesShape = (value: unknown): value is Scene[] =>
  Array.isArray(value) && value.every(scene);
const refuse = (path: string) => {
  if (
    existsSync(path) ||
    (() => {
      try {
        lstatSync(path);
        return true;
      } catch {
        return false;
      }
    })()
  )
    throw new Error(`Refusing existing output: ${path}`);
};
/** Tool and output folders: never part of a fingerprint or a copy. */
const SKIP_DIRS = ['node_modules', 'renders', 'work', '.hyperframes'];
function files(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => !SKIP_DIRS.includes(name))
    .flatMap((name) => {
      const path = join(dir, name),
        stat = lstatSync(path);
      if (stat.isSymbolicLink()) throw new Error(`Refusing symlink: ${path}`);
      return stat.isDirectory() ? files(path) : [path];
    });
}
async function hash(path: string) {
  const sum = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    if (!(chunk instanceof Buffer)) throw new Error('Unexpected stream chunk');
    sum.update(chunk);
  }
  return sum.digest('hex');
}
async function fingerprint() {
  const entries: [string, string][] = [];
  for (const path of files(source)) entries.push([relative(source, path), await hash(path)]);
  for (const path of ['guides/route-steps.json', 'course-names.json'])
    entries.push([`@menu/${path}`, await hash(join(root, 'docs/pages/sdlc-development', path))]);
  return Object.fromEntries(entries);
}
async function renderFingerprint() {
  const sum = createHash('sha256');
  for (const path of files(project).sort()) {
    if (path !== stateFile) sum.update(`${relative(project, path)}\0${await hash(path)}\0`);
  }
  return sum.digest('hex');
}
/** The state of this run: put here once the phase has read or written it, and read by every command. */
const stateBox: { current?: State } = {};
const current = (): State => {
  const state = stateBox.current;
  if (!state) throw new Error('Render state is not loaded');
  return state;
};
function command(bin: string, args: string[], capture = false): string {
  current().commands.push(
    [bin, ...args].map((value) => `'${value.replaceAll("'", "'\\''")}'`).join(' '),
  );
  try {
    return execFileSync(bin, args, {
      cwd: project,
      env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_SKIP_SKILLS: '1' },
      encoding: 'utf8',
      stdio: capture ? 'pipe' : 'inherit',
    });
  } finally {
    save(stateFile, current());
  }
}
async function immutable() {
  const state = current();
  if (JSON.stringify(await fingerprint()) !== JSON.stringify(state.source))
    throw new Error('Source changed since prepare');
  for (const [path, expected] of Object.entries(state.source)) {
    if (path.startsWith('assets/') && (await hash(join(project, path))) !== expected)
      throw new Error(`Generated asset changed: ${path}`);
  }
}
function prepare() {
  for (const path of [project, movie, frames, report]) refuse(path);
  const { steps, names } = loadCourseMenu();
  const map = reloadedMap(readFileSync(join(source, MAP_SCENE), 'utf8'), steps, names);
  const visible = labelReplacer(steps, map.pairs);
  mkdirSync(project, { recursive: true });
  cpSync(source, project, {
    recursive: true,
    filter: (path) => !SKIP_DIRS.includes(basename(path)),
  });
  for (const path of files(project).filter((p) => relative(project, p) !== MAP_SCENE))
    rewriteGenerated(path, relative(project, path), visible);
  writeFileSync(join(project, MAP_SCENE), map.html);
}
function hyperframes(args: string[]) {
  const bin = process.env.HYPERFRAMES_BIN,
    version = process.env.HYPERFRAMES_VERSION;
  if (!bin || !version || !/^\d+\.\d+\.\d+$/u.test(version))
    throw new Error(
      'Set HYPERFRAMES_BIN and exact HYPERFRAMES_VERSION; no runtime install is performed',
    );
  const actual = command(bin, ['--version'], true).trim();
  if (!new RegExp(`(?:^|\\s)v?${version.replaceAll('.', '\\.')}($|\\s)`, 'u').test(actual))
    throw new Error(`HyperFrames version mismatch: ${actual}`);
  if (current().version && current().version !== version)
    throw new Error('HyperFrames version differs from previous phase');
  current().version = version;
  command(bin, [...args, project]);
}
/** The film is Full HD 30 fps; ffprobe may round the duration by up to two frames. */
const FILM_WIDTH = 1920;
const FILM_HEIGHT = 1080;
const MAX_DURATION_DRIFT_SECONDS = 0.2;
function probeDuration(expected: number) {
  const probe: unknown = JSON.parse(
    command(
      'ffprobe',
      ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', movie],
      true,
    ),
  );
  if (
    !record(probe) ||
    !record(probe.format) ||
    typeof probe.format.duration !== 'string' ||
    !Array.isArray(probe.streams)
  )
    throw new Error('Invalid ffprobe output');
  const streams = probe.streams.filter(record);
  const duration = Number(probe.format.duration),
    video = streams.find((s) => s.codec_type === 'video');
  if (
    !Number.isFinite(duration) ||
    Math.abs(duration - expected) > MAX_DURATION_DRIFT_SECONDS ||
    video?.width !== FILM_WIDTH ||
    video.height !== FILM_HEIGHT ||
    video.r_frame_rate !== '30/1' ||
    !streams.some((s) => s.codec_type === 'audio')
  )
    throw new Error('Film duration, dimensions, fps or audio do not match the source');
  return duration;
}
/** Frame sampling: one frame before and after every scene edge, and a few points inside. */
const FRAME_RATE = 30;
const FRAME_SECONDS = 1 / FRAME_RATE;
const NEAR_EDGE_SECONDS = 0.1;
const PAST_EDGE_SECONDS = 0.3;
const TIME_LABEL_DIGITS = 6;

const sceneStart = (scene: Scene, start: number): number =>
  scene.overlay && scene.tail ? start - scene.duration : start;

function boundaryTimes(scenes: Scene[], duration: number): Set<number> {
  const times = new Set([
    0,
    NEAR_EDGE_SECONDS,
    PAST_EDGE_SECONDS,
    Math.max(0, duration - FRAME_SECONDS),
  ]);
  const inside = (t: number): boolean => t >= 0 && t < duration;
  let start = 0;
  for (const scene of scenes) {
    const at = sceneStart(scene, start);
    [
      at - FRAME_SECONDS,
      at,
      at + NEAR_EDGE_SECONDS,
      at + PAST_EDGE_SECONDS,
      at + scene.duration / 2,
      at + scene.duration - FRAME_SECONDS,
    ]
      .filter(inside)
      .forEach((t) => times.add(t));
    start += scene.overlay ? 0 : scene.duration;
  }
  return times;
}

const grabFrame = (time: string): void => {
  command('ffmpeg', [
    '-v',
    'error',
    '-n',
    '-ss',
    time,
    '-i',
    movie,
    '-frames:v',
    '1',
    join(frames, `${time}.png`),
  ]);
};

async function makeReport() {
  const state = current();
  refuse(report);
  refuse(frames);
  if (!state.rendered || !state.checked)
    throw new Error('Successful check and render are required before report');
  const scenes = load(join(project, 'scenes.json'), scenesShape);
  const expected = scenes.reduce((sum, s) => sum + (s.overlay ? 0 : s.duration), 0);
  const duration = probeDuration(expected);
  const timestamps = [
    ...new Set([...boundaryTimes(scenes, duration)].map((time) => time.toFixed(TIME_LABEL_DIGITS))),
  ].sort((a, b) => Number(a) - Number(b));
  mkdirSync(frames);
  for (const time of timestamps) grabFrame(time);
  await immutable();
  const sha256 = await hash(movie);
  writeFileSync(
    report,
    `# ${block}\n\nTechnical checks completed. Visual review: NOT_RUN; READY requires independent frame review.\n\nDuration: ${duration}s (source ${expected}s).\nResolution: 1920×1080, 30 fps.\nHyperFrames: ${String(state.version)}\nSHA256: ${sha256}\nBoundary frames: ${timestamps.length} full-size PNGs in ${relative(root, frames)}\nSource and copied assets: byte-identical to prepare snapshot.\n\nCommands (cwd ${project}):\n\n\`\`\`sh\n${state.commands.join('\n')}\n\`\`\`\n`,
    { flag: 'wx' },
  );
}
/** The old render permission is void: a check starts from zero. */
function startCheck(): void {
  const state = current();
  state.checked = false;
  delete state.checkedInputs;
  save(stateFile, state);
}

/** Run the external check; the generated project may not change while it runs. */
async function runCheck(): Promise<void> {
  const state = current();
  const inputs = await renderFingerprint();
  hyperframes(['check']);
  if ((await renderFingerprint()) !== inputs)
    throw new Error('Generated render inputs changed during check');
  state.checkedInputs = inputs;
  state.checked = true;
  save(stateFile, state);
}

async function runRender(): Promise<void> {
  const state = current();
  refuse(movie);
  if (!state.checked) throw new Error('Run check successfully before render');
  if ((await renderFingerprint()) !== state.checkedInputs)
    throw new Error('Generated render inputs changed since check; run check again');
  hyperframes([
    'render',
    '--fps',
    '30',
    '--crf',
    '20',
    '--workers',
    '1',
    '--video-frame-format',
    'png',
    '--output',
    movie,
  ]);
  state.rendered = true;
  save(stateFile, state);
}

try {
  if (existsSync(output) && lstatSync(output).isSymbolicLink())
    throw new Error('Refusing symlinked renders directory');
  if (phase === 'prepare' || phase === 'all') {
    const snapshot = await fingerprint();
    prepare();
    stateBox.current = {
      source: snapshot,
      commands: [
        `# prepare cwd: ${root}\n'${process.execPath}' '${join(root, 'scripts/video/course-film/render-course-film.ts')}' ${block} prepare`,
      ],
    };
    save(stateFile, stateBox.current);
  } else stateBox.current = load(stateFile, stateShape);
  if (phase === 'check' || phase === 'all') startCheck();
  await immutable();
  if (phase === 'check' || phase === 'all') await runCheck();
  if (phase === 'render' || phase === 'all') await runRender();
  if (phase === 'report' || phase === 'all') await makeReport();
  await immutable();
  console.log(`${block}: ${phase} completed`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
