import '../player/pages/all-films-on-pages.ts';

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmod, cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { promisify } from 'node:util';

import { checkAlignmentSources } from './support/alignment-sources.ts';
import { checkCourseFilmTracks, readCourseFilmTrackPins } from './support/course-film-tracks.ts';
import { cuesOf } from './support/cue-durations.ts';
import { DURATION_EXCEPTIONS } from './support/duration-exceptions.ts';
import { checkEnglishTracks } from './support/english-tracks.ts';
import { generatorOf, hasTerms, materializeShared } from './support/shared-films.ts';

const exec = promisify(execFile);
const VIDEO = 'video';
const SITE_TRACKS = 'docs/pages/sdlc-development/guides/assets/video';

/** Manual tracks: no generator in the tree, not used on the site. */
const MANUAL: Record<string, string> = {};

/** "Flicker" threshold: a cue shorter than this is an error with no exceptions. */
const MIN_HARD_SECONDS = 0.7;

/** <0.7 s in manual tracks: no generator, fix is a separate task (ASK in the report). */
const MANUAL_HARD_EXCEPTIONS: Record<string, Record<number, string>> = {};

const GENERATOR_FILE = {
  'build-captions': 'build-captions.ts',
  'make-vtt': 'make-vtt.ts',
  build: 'build.ts',
} as const;

type Generator = keyof typeof GENERATOR_FILE;

const HINT = {
  'build-captions': 'build-captions.ts',
  'make-vtt': 'make-vtt.ts',
  build: 'build.ts',
  chapters: 'make-chapters.ts',
} as const;

interface Video {
  name: string;
  film: string;
  tracks: string[];
  chapters: string[];
  generator?: Generator;
  /** Why the clip is outside verification. */
  blockedBy?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Git files: detection of clips, tracks and inputs does not depend on the working copy. */
const trackedFiles = async (): Promise<Set<string>> => {
  const { stdout } = await exec('git', ['ls-files', '--', VIDEO, SITE_TRACKS]);
  return new Set(stdout.split('\n').filter((path) => path !== ''));
};

/** .vtt under the directory; symlinks are not followed. */
const vttUnder = async (dir: string): Promise<string[]> => {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await vttUnder(path)));
    else if (entry.isFile() && entry.name.endsWith('.vtt')) found.push(path);
  }
  return found.sort();
};

const videoOf = (name: string, tracked: Set<string>): Video => {
  const film = `${VIDEO}/${name}/film`;
  const folder = `${VIDEO}/${name}`;
  const tracks = [...tracked]
    .filter((path) => path.startsWith(`${folder}/`) && path.endsWith('.vtt'))
    .filter((path) => !path.endsWith('.chapters.vtt') && !/\.(?:en|he)\.vtt$/u.test(path))
    .sort();
  const site = `${SITE_TRACKS}/${name}.vtt`;
  if (tracked.has(site)) tracks.push(site);
  const chapters = [...tracked].filter(
    (path) => path.startsWith(`${folder}/`) && path.endsWith('.chapters.vtt'),
  );
  const generator = generatorOf(name, tracked);
  const alignments = [...tracked].filter(
    (path) => path.startsWith(`${film}/assets/vo/`) && path.endsWith('.alignment.json'),
  ).length;
  const ready =
    generator !== undefined &&
    tracked.has(`${film}/scenes.json`) &&
    (generator === 'build' || hasTerms(name)) &&
    alignments > 0;
  const video: Video = {
    name,
    film,
    tracks: tracks.sort(),
    chapters: chapters.sort(),
    ...(generator === undefined ? {} : { generator }),
  };
  if (generator !== undefined && !ready)
    video.blockedBy = 'входы генератора (scenes.json, terms.json, alignment) не в Git';
  if (generator === undefined && (video.tracks.length > 0 || video.chapters.length > 0))
    video.blockedBy = 'генератора дорожки в дереве нет';
  return video;
};

const discoverVideos = (tracked: Set<string>): Video[] => {
  const names = new Set<string>();
  for (const path of tracked) {
    if (path.startsWith(`${VIDEO}/`) && path.endsWith('.vtt')) names.add(path.split('/')[1] ?? '');
    if (path.startsWith(SITE_TRACKS) && path.endsWith('.vtt')) names.add(basename(path, '.vtt'));
    if (/^video\/[^/]+\/film\/tools\/(?:build-captions|make-vtt|build)\.ts$/u.test(path))
      names.add(path.split('/')[1] ?? '');
  }
  return [...names]
    .filter((name) => name !== '')
    .sort()
    .map((name) => videoOf(name, tracked));
};

/** Copy of film only from tracked files: untracked inputs and .vtt files have no effect. */
interface FilmPrepareRequest {
  readonly video: Video;
  readonly root: string;
  readonly full: boolean;
  readonly tracked: Set<string>;
}

const isCopiedInput = (rel: string, full: boolean): boolean =>
  full ||
  rel.startsWith('tools/') ||
  rel === 'scenes.json' ||
  rel === 'narration.json' ||
  rel === 'terms.json' ||
  /^assets\/vo(?:-en)?\/[^/]+\.alignment\.json$/u.test(rel);

const copiedInputs = (
  prefix: string,
  full: boolean,
  tracked: Set<string>,
): { path: string; rel: string }[] =>
  [...tracked]
    .filter((path) => path.startsWith(prefix))
    .map((path) => ({ path, rel: path.slice(prefix.length) }))
    .filter(({ rel }) => isCopiedInput(rel, full));

const prepareFilm = async (request: FilmPrepareRequest): Promise<string> => {
  const { video, root, full, tracked } = request;
  const film = join(root, 'film');
  for (const { path, rel } of copiedInputs(`${video.film}/`, full, tracked)) {
    const target = join(film, rel);
    await mkdir(dirname(target), { recursive: true });
    await cp(path, target);
  }
  await materializeShared(video.name, film);
  return film;
};

interface NodeRunRequest {
  readonly script: string;
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly args?: string[];
}

const runNode = async (request: NodeRunRequest): Promise<void> => {
  const { script, cwd, env = process.env, args = [] } = request;
  await exec(process.execPath, [script, ...args], { cwd, env });
};

/** Fragment around the first discrepancy — by characters, so glyphs do not break in logs. */
const describeDiff = (expected: string, actual: string): string => {
  const want = Array.from(expected);
  const got = Array.from(actual);
  let index = 0;
  while (index < want.length && index < got.length && want[index] === got[index]) index++;
  const line = expected.slice(0, index).split('\n').length;
  const around = (chars: string[]): string =>
    chars
      .slice(Math.max(0, index - 25), index + 25)
      .join('')
      .replaceAll('\n', '\\n');
  return `символ ${index}, строка ${line}: собрано «${around(got)}», в Git «${around(want)}»`;
};

interface TrackCompareRequest {
  readonly video: string;
  readonly committed: string;
  readonly produced: string;
  readonly generator: keyof typeof HINT;
}

const sameTrack = async (request: TrackCompareRequest): Promise<void> => {
  const { video, committed, produced, generator } = request;
  const want = await readFile(committed, 'utf8');
  const got = await readFile(produced, 'utf8');
  if (got === want) return;
  assert.fail(
    `ролик ${video}: VTT рассинхронизирован с alignment, запусти node video/${video}/film/tools/${HINT[generator]} — ${committed}: ${describeDiff(want, got)}`,
  );
};

/** Cue duration tolerance: anything outside it is red, except explicit exceptions. */
const checkDurations = async (video: string, track: string, produced: string): Promise<void> => {
  for (const cue of cuesOf(await readFile(produced, 'utf8'))) {
    const allowed = DURATION_EXCEPTIONS[track];
    if (cue.duration < MIN_HARD_SECONDS)
      assert.fail(
        `ролик ${video}: ${track}: реплика ${cue.cue} длится ${cue.duration.toFixed(3)} с — короче ${MIN_HARD_SECONDS} с, это мелькание; слей её с соседней или продли паузу`,
      );
    const listed = cue.duration >= 1 && allowed?.long[cue.cue] !== undefined;
    const listedShort = cue.duration < 1 && allowed?.short[cue.cue] !== undefined;
    if ((cue.duration < 1 || cue.duration > 7) && !listed && !listedShort)
      assert.fail(
        `ролик ${video}: ${track}: реплика ${cue.cue} длится ${cue.duration.toFixed(3)} с — вне допуска 1,0–7,0 с; если это законно, добавь её в DURATION_EXCEPTIONS`,
      );
  }
};

/** A manual-track cue below the flicker threshold that is not listed with a reason. */
const isUnlistedFlash = (
  cue: { cue: number; duration: number },
  allowed: Record<number, string>,
): boolean => cue.duration < MIN_HARD_SECONDS && allowed[cue.cue] === undefined;

/** Manual track durations: <0.7 s is FAIL, except those listed with a reason. */
const checkManualDurations = async (track: string): Promise<void> => {
  const cues = cuesOf(await readFile(track, 'utf8'));
  const allowed = MANUAL_HARD_EXCEPTIONS[track] ?? {};
  for (const cue of cues)
    if (isUnlistedFlash(cue, allowed))
      assert.fail(
        `${track}: реплика ${cue.cue} длится ${cue.duration.toFixed(3)} с — короче ${MIN_HARD_SECONDS} с, мелькание; генератора у ручной дорожки нет — запиши причину в ASK`,
      );
  for (const [number, reason] of Object.entries(allowed)) {
    const cue = cues.find((item) => item.cue === Number(number));
    assert.ok(
      cue !== undefined && cue.duration < MIN_HARD_SECONDS,
      `исключение устарело для ${track} #${number}: ${reason}`,
    );
  }
};

const checkCaptionTrack = async (video: Video, produced: string): Promise<void> => {
  assert.equal(
    video.tracks.length > 0,
    true,
    `ролик ${video.name}: нет закоммиченной дорожки для сверки`,
  );
  const own = `video/${video.name}/${video.name}.vtt`;
  const site = `${SITE_TRACKS}/${video.name}.vtt`;
  for (const track of video.tracks) {
    assert.ok(
      track === own || track === site,
      `ролик ${video.name}: лишняя дорожка ${track} — генератор собирает одну дорожку ${own}`,
    );
    await sameTrack({
      video: video.name,
      committed: track,
      produced,
      generator: video.generator ?? 'build-captions',
    });
    await checkDurations(video.name, track, produced);
  }
};

const checkChaptersTrack = async (
  video: Video,
  root: string,
  tracked: Set<string>,
): Promise<void> => {
  const film = await prepareFilm({ video, root, full: true, tracked });
  const track = video.tracks.find((path) => basename(path) === `${video.name}.vtt`);
  assert.ok(track !== undefined, `ролик ${video.name}: нет дорожки для main-генератора глав`);
  await cp(track, join(root, `${video.name}.vtt`));
  await runNode({ script: join(film, 'tools/make-chapters.ts'), cwd: film });
  const produced = (await vttUnder(root)).find((path) => basename(path).endsWith('.chapters.vtt'));
  assert.ok(produced !== undefined, `ролик ${video.name}: make-chapters не собрал главы`);
  for (const chapterTrack of video.chapters)
    await sameTrack({
      video: video.name,
      committed: chapterTrack,
      produced,
      generator: 'chapters',
    });
};

const FFPROBE_SHIM = [
  '#!/usr/bin/env node',
  "const file = process.argv.at(-1) ?? '';",
  'const found = /scene-(\\d+)\\.mp3$/u.exec(file);',
  'const durations = JSON.parse(process.env.FFPROBE_DURATIONS ?? "{}");',
  'const scene = found === null ? null : String(Number(found[1]));',
  'if (scene === null || !(scene in durations)) process.exit(1);',
  'process.stdout.write(String(durations[scene]));',
  '',
].join('\n');

/** Full clip build: VTT, chapters, layout and scenes.json are written by one build.ts. */
const checkFilmBuild = async (video: Video, root: string, tracked: Set<string>): Promise<void> => {
  const film = await prepareFilm({ video, root, full: true, tracked });
  const parsed: unknown = JSON.parse(await readFile(join(video.film, 'scenes.json'), 'utf8'));
  if (!Array.isArray(parsed)) assert.fail(`ролик ${video.name}: scenes.json не массив`);
  const durations: Record<string, number> = {};
  for (const scene of parsed)
    if (isRecord(scene) && typeof scene.n === 'number' && typeof scene.audioDuration === 'number')
      durations[String(scene.n)] = scene.audioDuration;
  const bin = join(root, 'bin');
  await mkdir(bin);
  await writeFile(join(bin, 'ffprobe'), FFPROBE_SHIM);
  await chmod(join(bin, 'ffprobe'), 0o755);
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH ?? ''}`,
    FFPROBE_DURATIONS: JSON.stringify(durations),
  };
  await runNode({ script: join(film, 'tools/build.ts'), cwd: film, env });
  const produced = await vttUnder(root);
  const expected = [...video.tracks, ...video.chapters];
  for (const track of expected) {
    const found = produced.find((path) => basename(path) === basename(track));
    assert.ok(found !== undefined, `ролик ${video.name}: build.ts не собрал ${basename(track)}`);
    await sameTrack({ video: video.name, committed: track, produced: found, generator: 'build' });
    if (!track.endsWith('.chapters.vtt')) await checkDurations(video.name, track, found);
  }
  const scenesNow = await readFile(join(film, 'scenes.json'), 'utf8');
  const scenesInGit = await readFile(join(video.film, 'scenes.json'), 'utf8');
  assert.equal(
    scenesNow,
    scenesInGit,
    `ролик ${video.name}: пересобранный scenes.json разошёлся с закоммиченным — запусти node video/${video.name}/film/tools/build.ts`,
  );
};

const temporary = await mkdtemp(join(tmpdir(), 'video-captions-'));
const courseFilmTracks = await readCourseFilmTrackPins();
const tracked = await trackedFiles();
const legacy = new Set([...tracked].filter((path) => !courseFilmTracks.has(path)));
const videos = discoverVideos(legacy);
const guards: Promise<void>[] = [];
after(async () => {
  await rm(temporary, { recursive: true, force: true });
});

const verifiable = videos.filter(
  (video) =>
    (video.tracks.length > 0 || video.chapters.length > 0) && video.blockedBy === undefined,
);
for (const video of verifiable) {
  guards.push(
    test(`ролик ${video.name}: дорожки совпадают с генератором`, async () => {
      const root = await mkdtemp(join(temporary, `${video.name}-`));
      try {
        if (video.generator === 'build') {
          await checkFilmBuild(video, root, tracked);
          return;
        }
        const film = await prepareFilm({ video, root, full: false, tracked });
        await runNode({
          script: join(film, 'tools', GENERATOR_FILE[video.generator ?? 'build-captions']),
          cwd: film,
        });
        const captionVtt = (await vttUnder(root)).filter((path) => !path.endsWith('.chapters.vtt'));
        assert.equal(
          captionVtt.length,
          1,
          `ролик ${video.name}: генератор собрал ${captionVtt.length} дорожек вместо одной`,
        );
        const produced = captionVtt[0];
        assert.ok(produced !== undefined);
        await checkCaptionTrack(video, produced);
        if (video.chapters.length > 0)
          await checkChaptersTrack(video, join(root, 'chapters'), tracked);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    }),
  );
}

guards.push(
  test('голосовые alignment block-0 и block-map сверяются с закоммиченными', async () => {
    await checkAlignmentSources(tracked);
  }),
);

guards.push(
  test('ручные дорожки перечислены с причиной, порог <0,7 с проверяется', async (t) => {
    const manual = videos
      .filter(
        (video) =>
          video.blockedBy !== undefined && (video.tracks.length > 0 || video.chapters.length > 0),
      )
      .map((video) => video.name)
      .sort();
    assert.deepEqual(
      manual,
      Object.keys(MANUAL).sort(),
      'список ручных дорожек в тесте разошёлся с деревом',
    );
    for (const name of manual) t.diagnostic(`ролик ${name}: ${MANUAL[name] ?? ''}`);
    for (const video of videos)
      if (video.blockedBy !== undefined)
        for (const track of video.tracks) await checkManualDurations(track);
  }),
);

guards.push(
  test('EN captions preserve source timing or match the English dub alignment', async () => {
    await checkEnglishTracks(temporary, courseFilmTracks);
  }),
);

guards.push(
  test('каждая закоммиченная дорожка сравнена или явно отнесена к ручным', async () => {
    const listed = (await exec('git', ['ls-files', '--', '*.vtt'])).stdout
      .split('\n')
      .filter((path) => path !== '');
    const russianTracks = listed.filter(
      (path) =>
        !courseFilmTracks.has(path) &&
        !/\.(?:en|he)\.vtt$/u.test(path) &&
        !path.endsWith('.chapters.en.vtt'),
    );
    const known = new Set<string>();
    for (const video of videos)
      for (const track of [...video.tracks, ...video.chapters]) known.add(track);
    assert.deepEqual(
      russianTracks.filter((path) => !known.has(path)),
      [],
      'в Git есть русские дорожки, которые тест не видит: добавь их ролику',
    );
    assert.deepEqual(
      [...known].filter((path) => !russianTracks.includes(path)),
      [],
      'тест ждёт русские дорожки, которых нет в Git',
    );
    for (const track of russianTracks) {
      // Chapters are tracks too: a section shorter than 0.7 s is unreadable, one scan covers all VTT files.
      const flashing = cuesOf(await readFile(track, 'utf8'))
        .filter((cue) => cue.duration < MIN_HARD_SECONDS)
        .map((cue) => `${cue.cue} (${cue.duration.toFixed(3)} с)`);
      assert.deepEqual(flashing, [], `${track}: реплики короче ${MIN_HARD_SECONDS} с — мелькание`);
    }
    for (const [track, exceptions] of Object.entries(DURATION_EXCEPTIONS)) {
      assert.ok(
        known.has(track),
        `исключение по длительности ссылается на неизвестную дорожку ${track}`,
      );
      for (const [number, reason] of [
        ...Object.entries(exceptions.short),
        ...Object.entries(exceptions.long),
      ]) {
        assert.ok(Number(number) >= 1, `исключение ${track}: номер реплики ${number}`);
        assert.ok(
          reason.trim().length >= 10,
          `исключение ${track} #${number}: причина пустая или короче 10 символов`,
        );
      }
      const cues = cuesOf(await readFile(track, 'utf8'));
      const short = cues
        .filter((cue) => cue.duration >= MIN_HARD_SECONDS && cue.duration < 1)
        .map((cue) => cue.cue);
      const long = cues.filter((cue) => cue.duration > 7).map((cue) => cue.cue);
      assert.deepEqual(
        [short, long],
        [Object.keys(exceptions.short).map(Number), Object.keys(exceptions.long).map(Number)],
        `исключение устарело для ${track}: проверь DURATION_EXCEPTIONS`,
      );
    }
  }),
);

guards.push(
  test('course film captions are tracked, pinned and readable', async () => {
    await checkCourseFilmTracks(courseFilmTracks, tracked, MIN_HARD_SECONDS);
  }),
);

await Promise.all(guards);
