import '../../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import {
  addGuideVideo,
  BLOCK_R1,
  BLOCK_R2,
  BLOCK_SDD,
  GUIDE_VIDEO_DIR,
  mediaUrl,
  sha256,
} from '../guide-video.ts';
import * as videoTest from '../guide-video-test-support.ts';

/** The SDD and OpenSpec film: tracked manifest, captions, chapters and poster under video/block-sdd/, videoTest.mp4 under the shared video dir. */
const sddFixture = async (withVideo: boolean, withPoster = true) => {
  const root = await mkdtemp(join(tmpdir(), 'guide-video-sdd-'));
  await videoTest.copyGuideAssets(root);
  await mkdir(join(root, 'video/block-sdd'), { recursive: true });
  for (const file of [
    'block-sdd.vtt',
    'block-sdd.chapters.json',
    ...(withPoster ? ['block-sdd-poster.jpg'] : []),
  ]) {
    await cp(resolve('video/block-sdd', file), join(root, 'video/block-sdd', file));
  }
  await writeFile(
    join(root, BLOCK_SDD.manifest),
    JSON.stringify({
      file: 'block-sdd-720p.mp4',
      sha256: sha256(videoTest.mp4),
      size: videoTest.mp4.length,
      url: mediaUrl('block-sdd-720p.mp4', sha256(videoTest.mp4)),
    }),
  );
  if (withVideo) await writeFile(join(root, GUIDE_VIDEO_DIR, 'block-sdd-720p.mp4'), videoTest.mp4);
  const out = join(root, 'out');
  await mkdir(join(out, 'guides'), { recursive: true });
  const page = '<html><head></head><body><main id="guide-content"></main></body></html>';
  await writeFile(join(out, 'guides/p3-sdd.html'), page);
  return { root, out, page };
};

await test('SDD film: without the videoTest.mp4 its page is untouched', async (t) => {
  const { root, out, page } = await sddFixture(false);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_SDD), false);
  assert.equal(await readFile(join(out, 'guides/p3-sdd.html'), 'utf8'), page);
});

await test('SDD film: the player gets its file, captions, poster and part mode', async (t) => {
  const { root, out } = await sddFixture(true);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_SDD), true);
  const html = await readFile(join(out, 'guides/p3-sdd.html'), 'utf8');
  assert.match(
    html,
    /id="guide-video-chapters" data-file="block-sdd-720p\.mp4" data-vtt="block-sdd\.vtt" data-aria="[^"]+" data-steps="0" data-poster="block-sdd-poster\.jpg">\[\{"n":0,/u,
  );
  await videoTest.assertGuideVideoAssets(out, 'block-sdd');
});

await test('a film without a poster file gets no poster attribute and no copy', async (t) => {
  const { root, out } = await sddFixture(true, false);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_SDD), true);
  assert.doesNotMatch(await readFile(join(out, 'guides/p3-sdd.html'), 'utf8'), /data-poster/u);
  assert.deepEqual(
    (await readdir(join(out, 'guides/assets/video'))).filter((name) => name.endsWith('.jpg')),
    [],
  );
});

await test('the player never autoplays and keeps the whole 16:9 frame', async (t) => {
  const { root, out } = await sddFixture(true);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_SDD), true);
  const player = await readFile(join(out, 'guides/assets/video/guide-video.js'), 'utf8');
  assert.doesNotMatch(player, /autoplay/u);
  assert.match(player, /<video controls preload="metadata" playsinline/u);
  const css = await readFile(join(out, 'guides/assets/video/guide-video.css'), 'utf8');
  assert.match(css, /\.lesson-video video \{[^}]*width: 100%; aspect-ratio: 16 \/ 9;/u);
  assert.doesNotMatch(css, /object-fit: cover/u);
});

await test('SDD film manifest matches its release assets, subtitles, chapters and poster', async () => {
  const dir = resolve(import.meta.dirname, '../../../../../video/block-sdd');
  const manifest = await videoTest.readMasterManifest(dir);
  assert.match(manifest.sha256, /^[0-9a-f]{64}$/u);
  assert.match(manifest.master.sha256, /^[0-9a-f]{64}$/u);
  assert.ok(manifest.sha256.startsWith(manifest.version));
  assert.equal(manifest.url, mediaUrl(manifest.file, manifest.sha256));
  videoTest.assertMasterPin(manifest.master);
  const chapters = await videoTest.readFilmChapters(dir, 'block-sdd');
  assert.deepEqual(
    chapters.map((chapter) => chapter.n),
    [0, 1, 2, 3, 4, 5],
  );
  assert.ok((await readFile(resolve(dir, 'block-sdd.vtt'), 'utf8')).startsWith('WEBVTT\n'));
  assert.equal(
    (await readFile(resolve(dir, 'block-sdd-poster.jpg'))).subarray(0, 2).toString('hex'),
    'ffd8',
  );
});

/**
 * The C1 film: tracked manifest, captions, chapters and poster under video/block-r1/, videoTest.mp4 under
 * the shared video dir.
 */
const r1Fixture = async (withVideo: boolean, withPoster = true) => {
  const root = await mkdtemp(join(tmpdir(), 'guide-video-r1-'));
  await videoTest.copyGuideAssets(root);
  await mkdir(join(root, 'video/block-r1'), { recursive: true });
  for (const file of [
    'block-r1.vtt',
    'block-r1.chapters.json',
    ...(withPoster ? ['block-r1-poster.jpg'] : []),
  ]) {
    await cp(resolve('video/block-r1', file), join(root, 'video/block-r1', file));
  }
  await writeFile(
    join(root, BLOCK_R1.manifest),
    JSON.stringify({
      file: 'block-r1-720p.mp4',
      sha256: sha256(videoTest.mp4),
      size: videoTest.mp4.length,
      url: mediaUrl('block-r1-720p.mp4', sha256(videoTest.mp4)),
    }),
  );
  if (withVideo) await writeFile(join(root, GUIDE_VIDEO_DIR, 'block-r1-720p.mp4'), videoTest.mp4);
  const out = join(root, 'out');
  await mkdir(join(out, 'guides'), { recursive: true });
  const page = '<html><head></head><body><main id="guide-content"></main></body></html>';
  await writeFile(join(out, 'guides/s1-git.html'), page);
  return { root, out, page };
};

await test('С1 film: without the videoTest.mp4 its page is untouched', async (t) => {
  const { root, out, page } = await r1Fixture(false);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_R1), false);
  assert.equal(await readFile(join(out, 'guides/s1-git.html'), 'utf8'), page);
});

await test('С1 film: the player gets its file, captions, poster and part mode', async (t) => {
  const { root, out } = await r1Fixture(true);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_R1), true);
  const html = await readFile(join(out, 'guides/s1-git.html'), 'utf8');
  assert.match(
    html,
    /id="guide-video-chapters" data-file="block-r1-720p\.mp4" data-vtt="block-r1\.vtt" data-aria="[^"]+" data-steps="0" data-poster="block-r1-poster\.jpg">\[\{"n":0,/u,
  );
  await videoTest.assertGuideVideoAssets(out, 'block-r1');
});

await test('С1 film manifest matches its release assets, subtitles, chapters and poster', async () => {
  const dir = resolve(import.meta.dirname, '../../../../../video/block-r1');
  const manifest = await videoTest.readMasterManifest(dir);
  assert.match(manifest.sha256, /^[0-9a-f]{64}$/u);
  assert.match(manifest.master.sha256, /^[0-9a-f]{64}$/u);
  assert.ok(manifest.sha256.startsWith(manifest.version));
  assert.equal(manifest.url, mediaUrl(manifest.file, manifest.sha256));
  videoTest.assertMasterPin(manifest.master);
  const chapters = await videoTest.readFilmChapters(dir, 'block-r1');
  assert.deepEqual(
    chapters.map((chapter) => chapter.n),
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  assert.ok((await readFile(resolve(dir, 'block-r1.vtt'), 'utf8')).startsWith('WEBVTT\n'));
  assert.equal(
    (await readFile(resolve(dir, 'block-r1-poster.jpg'))).subarray(0, 2).toString('hex'),
    'ffd8',
  );
});

/**
 * The C2 film: tracked manifest, captions, chapters and poster under video/block-r2/, videoTest.mp4 under
 * the shared video dir.
 */
const r2Fixture = async (withVideo: boolean) => {
  const root = await mkdtemp(join(tmpdir(), 'guide-video-r2-'));
  await videoTest.copyGuideAssets(root);
  await mkdir(join(root, 'video/block-r2'), { recursive: true });
  for (const file of ['block-r2.vtt', 'block-r2.chapters.json', 'block-r2-poster.jpg']) {
    await cp(resolve('video/block-r2', file), join(root, 'video/block-r2', file));
  }
  await writeFile(
    join(root, BLOCK_R2.manifest),
    JSON.stringify({
      file: 'block-r2-720p.mp4',
      sha256: sha256(videoTest.mp4),
      size: videoTest.mp4.length,
      url: mediaUrl('block-r2-720p.mp4', sha256(videoTest.mp4)),
    }),
  );
  if (withVideo) await writeFile(join(root, GUIDE_VIDEO_DIR, 'block-r2-720p.mp4'), videoTest.mp4);
  const out = join(root, 'out');
  await mkdir(join(out, 'guides'), { recursive: true });
  const page = '<html><head></head><body><main id="guide-content"></main></body></html>';
  await writeFile(join(out, 'guides/s2-review.html'), page);
  return { root, out, page };
};

await test('С2 film: without the videoTest.mp4 its page is untouched', async (t) => {
  const { root, out, page } = await r2Fixture(false);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_R2), false);
  assert.equal(await readFile(join(out, 'guides/s2-review.html'), 'utf8'), page);
});

await test('С2 film: the player gets its file, captions, poster and part mode', async (t) => {
  const { root, out } = await r2Fixture(true);
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(await addGuideVideo(out, root, BLOCK_R2), true);
  const html = await readFile(join(out, 'guides/s2-review.html'), 'utf8');
  assert.match(
    html,
    /id="guide-video-chapters" data-file="block-r2-720p\.mp4" data-vtt="block-r2\.vtt" data-aria="[^"]+" data-steps="0" data-poster="block-r2-poster\.jpg">\[\{"n":0,/u,
  );
  await videoTest.assertGuideVideoAssets(out, 'block-r2');
});

await test('С2 film manifest matches its release assets, subtitles, chapters and poster', async () => {
  const dir = resolve(import.meta.dirname, '../../../../../video/block-r2');
  const manifest = await videoTest.readMasterManifest(dir);
  assert.match(manifest.sha256, /^[0-9a-f]{64}$/u);
  assert.match(manifest.master.sha256, /^[0-9a-f]{64}$/u);
  assert.ok(manifest.sha256.startsWith(manifest.version));
  assert.equal(manifest.url, mediaUrl(manifest.file, manifest.sha256));
  videoTest.assertMasterPin(manifest.master);
  const chapters = await videoTest.readFilmChapters(dir, 'block-r2');
  assert.deepEqual(
    chapters.map((chapter) => chapter.n),
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  assert.ok((await readFile(resolve(dir, 'block-r2.vtt'), 'utf8')).startsWith('WEBVTT\n'));
  assert.equal(
    (await readFile(resolve(dir, 'block-r2-poster.jpg'))).subarray(0, 2).toString('hex'),
    'ffd8',
  );
});
