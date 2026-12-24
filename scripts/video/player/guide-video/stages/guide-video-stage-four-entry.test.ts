import '../../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { addGuideVideo, BLOCK_R4NEW, BLOCK_TEAM, mediaUrl } from '../guide-video.ts';
import {
  assertGuideVideoAssets,
  assertMasterPin,
  partFilmFixture,
  readFilmChapters,
  readMasterManifest,
  readPage,
  removeAfter,
} from '../guide-video-test-support.ts';

/**
 * The C4-new film: tracked manifest, captions, chapters and poster under video/block-r4new/, mp4
 * under the shared video dir.
 */
const r4newFixture = (withVideo: boolean) =>
  partFilmFixture(BLOCK_R4NEW, 'guides/s4a-new.html', withVideo);

await test('С4-new film: without the mp4 its page is untouched', async (t) => {
  const { root, out, page } = await r4newFixture(false);
  removeAfter(t, root);
  assert.equal(await addGuideVideo(out, root, BLOCK_R4NEW), false);
  assert.equal(await readPage(out, 'guides/s4a-new.html'), page);
});

await test('С4-new film: the player gets its file, captions, poster and part mode', async (t) => {
  const { root, out } = await r4newFixture(true);
  removeAfter(t, root);
  assert.equal(await addGuideVideo(out, root, BLOCK_R4NEW), true);
  const html = await readPage(out, 'guides/s4a-new.html');
  assert.match(
    html,
    /id="guide-video-chapters" data-file="block-r4new-720p\.mp4" data-vtt="block-r4new\.vtt" data-aria="[^"]+" data-steps="0" data-poster="block-r4new-poster\.jpg">\[\{"n":0,/u,
  );
  await assertGuideVideoAssets(out, 'block-r4new');
});

await test('С4-new film manifest matches its release assets, subtitles, chapters and poster', async () => {
  const dir = resolve(import.meta.dirname, '../../../../../video/block-r4new');
  const manifest = await readMasterManifest(dir);
  assert.match(manifest.sha256, /^[0-9a-f]{64}$/u);
  assert.match(manifest.master.sha256, /^[0-9a-f]{64}$/u);
  assert.ok(manifest.sha256.startsWith(manifest.version));
  assert.equal(manifest.url, mediaUrl(manifest.file, manifest.sha256));
  assertMasterPin(manifest.master);
  const chapters = await readFilmChapters(dir, 'block-r4new');
  assert.deepEqual(
    chapters.map((chapter) => chapter.n),
    [0, 1, 2, 3, 4, 5, 6],
  );
  assert.ok((await readFile(resolve(dir, 'block-r4new.vtt'), 'utf8')).startsWith('WEBVTT\n'));
  assert.equal(
    (await readFile(resolve(dir, 'block-r4new-poster.jpg'))).subarray(0, 2).toString('hex'),
    'ffd8',
  );
});

/** The Team film: tracked manifest, captions, chapters and poster under video/block-team/, mp4 under the shared video dir. */
const teamFixture = (withVideo: boolean) =>
  partFilmFixture(BLOCK_TEAM, 'guides/s4-team.html', withVideo);

await test('Team film: without the mp4 its page is untouched', async (t) => {
  const { root, out, page } = await teamFixture(false);
  removeAfter(t, root);
  assert.equal(await addGuideVideo(out, root, BLOCK_TEAM), false);
  assert.equal(await readPage(out, 'guides/s4-team.html'), page);
});

await test('Team film: the player gets its file, captions, poster and part mode', async (t) => {
  const { root, out } = await teamFixture(true);
  removeAfter(t, root);
  assert.equal(await addGuideVideo(out, root, BLOCK_TEAM), true);
  const html = await readPage(out, 'guides/s4-team.html');
  assert.match(
    html,
    /id="guide-video-chapters" data-file="block-team-720p\.mp4" data-vtt="block-team\.vtt" data-aria="[^"]+" data-steps="0" data-poster="block-team-poster\.jpg">\[\{"n":0,/u,
  );
  await assertGuideVideoAssets(out, 'block-team');
});

await test('Team film manifest matches its release assets, subtitles, chapters and poster', async () => {
  const dir = resolve(import.meta.dirname, '../../../../../video/block-team');
  const manifest = await readMasterManifest(dir);
  assert.match(manifest.sha256, /^[0-9a-f]{64}$/u);
  assert.match(manifest.master.sha256, /^[0-9a-f]{64}$/u);
  assert.ok(manifest.sha256.startsWith(manifest.version));
  assert.equal(manifest.url, mediaUrl(manifest.file, manifest.sha256));
  assertMasterPin(manifest.master);
  const chapters = await readFilmChapters(dir, 'block-team');
  assert.deepEqual(
    chapters.map((chapter) => chapter.n),
    [0, 1, 2, 3, 4, 5],
  );
  assert.ok((await readFile(resolve(dir, 'block-team.vtt'), 'utf8')).startsWith('WEBVTT\n'));
  assert.equal(
    (await readFile(resolve(dir, 'block-team-poster.jpg'))).subarray(0, 2).toString('hex'),
    'ffd8',
  );
});
