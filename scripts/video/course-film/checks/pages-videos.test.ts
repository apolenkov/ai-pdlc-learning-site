import '../../player/pages/all-films-on-pages.ts';

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, resolve } from 'node:path';
import { test } from 'node:test';

import {
  GUIDE_VIDEO_DIR,
  GUIDE_VIDEOS,
  localizedTrackPaths,
  readVideoManifest,
} from '../../player/guide-video/guide-video.ts';
import {
  addCourseFilmFixture,
  checkFilmsTakenOff,
  checkRussianDefaultMismatch,
} from '../course-film-pages-test-support.ts';
import { createLandingFixture } from './pages-videos-landing-support.ts';
import {
  checkPublishedFirstRender,
  createGuideFixture,
  hebrewTrackPaths,
  isRecord,
  recordField,
  workflowRuns,
  writeJson,
} from './pages-videos-test-support.ts';

const checkEmptyArgument = async (root: string, siteRoot: string, expected: string) => {
  await symlink(siteRoot, resolve(root, 'public'), 'dir');
  const check = resolve('scripts/video/course-film/checks/check-pages-videos.ts');
  const result = spawnSync(process.execPath, [check, ''], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, expected);
};

const workflowCommand = async (): Promise<string> => {
  const lines = await workflowRuns();
  const command = lines.find((line) => line.includes('check-pages-videos.ts'));
  assert.ok(command, 'the Pages workflow must run check-pages-videos.ts');
  assert.match(command, /check-pages-videos\.ts dist\/site$/u);
  const at = (needle: string) => lines.findIndex((line) => line.includes(needle));
  assert.ok(at('video:fetch') >= 0 && at('video:fetch') < at('build:site'), 'videos come first');
  assert.ok(at('build:site') >= 0 && at('build:site') < lines.indexOf(command));
  return command;
};

await test('Pages verifies localized tracks against manifests in one shared media tree', async (t) => {
  const sourceRoot = process.cwd();
  const root = await mkdtemp(resolve(tmpdir(), 'pages-videos-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const folder of ['scripts', 'data']) await symlink(resolve(folder), resolve(root, folder));
  const guideBytes = await createGuideFixture(sourceRoot, root);
  const hebrewTrackFiles = await createLandingFixture(sourceRoot, root);
  const siteRoot = resolve(root, 'dist/site');
  const guideMedia = resolve(siteRoot, 'media/guides/assets/video');
  const newVideo = await addCourseFilmFixture(sourceRoot, root, siteRoot);

  const command = await workflowCommand();
  const run = (env = process.env) =>
    spawnSync('sh', ['-c', command], { cwd: root, encoding: 'utf8', env });
  const complete = run();
  assert.equal(complete.status, 0, complete.stderr);
  await t.test('an empty output argument selects the public site', () =>
    checkEmptyArgument(root, siteRoot, complete.stdout),
  );
  const validNewVideo = await readFile(newVideo);
  await writeFile(newVideo, Buffer.alloc(validNewVideo.length));
  const badNewVideo = run();
  assert.notEqual(badNewVideo.status, 0);
  assert.match(badNewVideo.stderr, /landing-route\.ru\.mp4: SHA256 differs/u);
  await writeFile(newVideo, validNewVideo);
  await checkRussianDefaultMismatch(siteRoot, run);

  const [first] = GUIDE_VIDEOS;
  assert.ok(first, 'the guide fixture has at least one film');
  const firstManifestPath = resolve(root, first.manifest);
  const firstManifestBytes = await readFile(firstManifestPath);
  const firstManifestRaw: unknown = JSON.parse(firstManifestBytes.toString('utf8'));
  assert.ok(isRecord(firstManifestRaw));
  const firstLocalized = recordField(firstManifestRaw, 'localized');
  const firstEnglish = recordField(firstLocalized, 'en');
  assert.ok(firstEnglish?.video && firstEnglish.captions);
  delete firstEnglish.captions;
  await writeJson(firstManifestPath, firstManifestRaw);
  const missingVariantCaptions = run();
  assert.notEqual(missingVariantCaptions.status, 0);
  assert.match(missingVariantCaptions.stderr, /must have a verified captions pin/u);
  await writeFile(firstManifestPath, firstManifestBytes);
  const firstFile = 'guide-0.mp4';
  const firstGuideBytes = guideBytes.get(firstFile);
  assert.ok(firstGuideBytes, `${firstFile} was seeded into the guide fixture`);
  await checkPublishedFirstRender(resolve(guideMedia, firstFile), firstGuideBytes, run);
  const firstOutput = resolve(root, GUIDE_VIDEO_DIR, firstFile);
  const missing = await rm(firstOutput).then(() => run());
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /guide-0\.mp4/u);
  const originalVideo = guideBytes.get(firstFile);
  assert.ok(originalVideo);
  await writeFile(firstOutput, Buffer.alloc(originalVideo.length, 0));
  const corrupt = run();
  assert.notEqual(corrupt.status, 0);
  assert.match(corrupt.stderr, /SHA256 differs/u);
  await writeFile(firstOutput, 'truncated');
  const truncated = run();
  assert.notEqual(truncated.status, 0);
  assert.match(truncated.stderr, /size differs/u);
  await writeFile(firstOutput, originalVideo);

  const firstManifest = await readVideoManifest(root, first);
  const firstTracks = localizedTrackPaths(first, 'en', firstManifest);
  const firstTrackOutput = resolve(guideMedia, basename(firstTracks.vtt));
  const originalTrack = await readFile(firstTrackOutput);
  await writeFile(firstTrackOutput, Buffer.alloc(originalTrack.length));
  const badTrack = run();
  assert.notEqual(badTrack.status, 0);
  assert.match(badTrack.stderr, /SHA256 differs from/u);
  await writeFile(firstTrackOutput, originalTrack);
  assert.equal(run().status, 0);
  const firstHebrew = hebrewTrackPaths(first);
  const firstHebrewOutput = resolve(guideMedia, basename(firstHebrew.vtt));
  const validHebrewTrack = await readFile(firstHebrewOutput);
  await writeFile(firstHebrewOutput, Buffer.alloc(validHebrewTrack.length));
  const badHebrewTrack = run();
  assert.notEqual(badHebrewTrack.status, 0);
  assert.match(badHebrewTrack.stderr, /differs from/u);
  await writeFile(firstHebrewOutput, validHebrewTrack);

  const landingPage = resolve(siteRoot, 'he/index.html');
  const validLanding = await readFile(landingPage, 'utf8');
  const captionSource =
    'src="../media/guides/assets/video/course-films/landing-route/en-audio.he.vtt"';
  const chapterSource = `src="../media/landing-route/${hebrewTrackFiles.chapters}"`;
  const swappedLanding = validLanding
    .replace(captionSource, 'src="__HEBREW_TRACK_SWAP__"')
    .replace(chapterSource, captionSource)
    .replace('src="__HEBREW_TRACK_SWAP__"', chapterSource);
  await writeFile(landingPage, swappedLanding);
  assert.notEqual(run().status, 0, 'landing captions and chapters cannot be swapped');
  await writeFile(landingPage, validLanding);
  assert.equal(run().status, 0);
  checkFilmsTakenOff(run);
});
