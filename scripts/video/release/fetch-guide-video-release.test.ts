import '../player/pages/all-films-on-pages.ts';

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

import { BLOCK_0, GUIDE_VIDEO_DIR, sha256 } from '../player/guide-video/guide-video.ts';
import { download } from './guide-video-fetch-common.ts';
import { serveDelayedBody } from './media-deadline-test-support.ts';
import { MEDIA_RELEASE, mediaUrl } from './media-release.ts';

const run = promisify(execFile);
const FILM = Buffer.from('synthetic release asset');

/** A local stand-in for GitHub: the release URL answers with a redirect, like the real download. */
const serve = async (t: test.TestContext, asset: Buffer): Promise<string> => {
  const server: Server = createServer((request, response) => {
    if (request.url === '/releases/download/media-v1/asset.mp4') {
      response.writeHead(302, { location: '/storage/asset.mp4' }).end();
    } else if (request.url === '/storage/asset.mp4') {
      response.writeHead(200, { 'content-length': asset.length }).end(asset);
    } else response.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(
    () =>
      new Promise<void>((done) =>
        server.close(() => {
          done();
        }),
      ),
  );
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return `http://127.0.0.1:${address.port}/releases/download/media-v1/asset.mp4`;
};

const fetchInto = async (t: test.TestContext, url: string, row = 'nested') => {
  const root = await mkdtemp(join(tmpdir(), 'fetch-release-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, GUIDE_VIDEO_DIR), { recursive: true });
  await mkdir(dirname(join(root, BLOCK_0.manifest)), { recursive: true });
  const manifest = {
    file: 'block-0-720p.mp4',
    sha256: sha256(FILM),
    size: FILM.length,
    url: `${MEDIA_RELEASE}/${basename(new URL(url).pathname)}`,
  };
  await writeFile(join(root, BLOCK_0.manifest), JSON.stringify(manifest));
  const { stdout, stderr } = await run(
    process.execPath,
    [
      '--import',
      import.meta.resolve('./release-test-transport.ts'),
      resolve('scripts/video/release/fetch-guide-video.ts'),
      url,
    ],
    { cwd: root, env: { ...process.env, COURSE_NAV: row } },
  );
  return { root, stdout, stderr, target: join(root, GUIDE_VIDEO_DIR, 'block-0-720p.mp4') };
};

await test('asset names carry the content: <12 hex of sha256>-<file> in the media release', () => {
  assert.equal(
    mediaUrl('block-r2-720p.mp4', `0123456789ab${'f'.repeat(52)}`),
    `${MEDIA_RELEASE}/0123456789ab-block-r2-720p.mp4`,
  );
  assert.match(
    MEDIA_RELEASE,
    /^https:\/\/github\.com\/[\w-]+\/[\w-]+\/releases\/download\/[\w.-]+$/u,
  );
});

await test('video:fetch follows the release redirect and checks sha256', async (t) => {
  const url = await serve(t, FILM);
  const { stdout, target } = await fetchInto(t, url);
  assert.match(stdout, /^fetch-guide-video: fetched \(guides\//mu);
  assert.deepEqual(await readFile(target), FILM);
});

await test('a release asset with other bytes is refused and nothing is written', async (t) => {
  const url = await serve(t, Buffer.from('other bytes, same name'));
  const { stdout, stderr, target } = await fetchInto(t, url);
  assert.equal(stdout, '');
  assert.match(stderr, /^fetch-guide-video: skipped, .*does not match the manifest/u);
  await assert.rejects(readFile(target), /ENOENT/u);
});

await test('missing legacy-only release media is one stderr line, exit 0', async (t) => {
  const url = (await serve(t, FILM)).replace('asset.mp4', 'missing.mp4');
  const { stderr } = await fetchInto(t, url);
  assert.match(stderr, /^fetch-guide-video: skipped, .*HTTP 404/u);
  assert.equal(stderr.trim().split('\n').length, 1);
});

await test('the public film fetch fails closed if a required release asset is missing', async (t) => {
  const url = (await serve(t, FILM)).replace('asset.mp4', 'missing.mp4');
  await assert.rejects(fetchInto(t, url, 'public'), {
    code: 1,
    stderr: /^fetch-guide-video: skipped, [^\r\n]*HTTP 404\)\n$/u,
  });
});

await test('the video stream uses the same bounded body deadline', async (t) => {
  const { url, requestCount } = await serveDelayedBody(t, FILM, 800);
  const root = await mkdtemp(join(tmpdir(), 'video-deadline-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const request = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (_input: unknown, init?: RequestInit) => request(url, init));
  await assert.rejects(
    download(`${MEDIA_RELEASE}/asset.mp4`, join(root, 'part'), 100),
    /deadline/u,
  );
  assert.equal(requestCount(), 2);
});

await test('a manifest cannot request inline data as a release asset', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'video-origin-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await assert.rejects(download('data:text/plain,fixture', join(root, 'part')), /release URL/u);
});

await test('recordings stay inside their film even when a directory is a link', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'recording-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const script = 'video/_shared/fetch-rec.ts';
  for (const file of [
    script,
    'scripts/lib/read-if-exists.ts',
    'scripts/video/release/media-release.ts',
  ]) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await copyFile(file, join(root, file));
  }
  const film = join(root, 'video/block-0');
  const rec = join(film, 'film/assets/rec');
  await mkdir(dirname(rec), { recursive: true });
  const asset = {
    path: 'film/assets/rec/clip.mp4',
    sha256: sha256(FILM),
    url: `${MEDIA_RELEASE}/asset.mp4`,
  };
  await writeFile(join(film, 'rec-manifest.json'), JSON.stringify({ files: [asset], missing: [] }));
  const server = await serve(t, FILM);
  const args = [
    '--import',
    import.meta.resolve('./release-test-transport.ts'),
    script,
    'block-0',
    server,
  ];
  await symlink(root, rec, 'dir');
  await assert.rejects(run(process.execPath, args, { cwd: root }), /Invalid recording symlink/u);
  await assert.rejects(readFile(join(root, 'clip.mp4')), /ENOENT/u);
  await unlink(rec);
  await run(process.execPath, args, { cwd: root });
  assert.deepEqual(await readFile(join(film, asset.path)), FILM);
});
