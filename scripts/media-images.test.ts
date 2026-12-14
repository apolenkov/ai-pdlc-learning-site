import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import {
  fetchMediaImages,
  IMAGES_MANIFEST,
  IMAGES_RELEASE,
  imageUrl,
  readImagesManifest,
} from './media-images.ts';

const PICTURE = Buffer.from('synthetic picture');
const PATH = 'video/film/poster.jpg';
const image = {
  path: PATH,
  sha256: createHash('sha256').update(PICTURE).digest('hex'),
  size: PICTURE.length,
};
const assetName = `${image.sha256.slice(0, 12)}-poster.jpg`;

/** A local stand-in for the release; counts the requests it answers. */
const serve = async (t: test.TestContext, asset: Buffer) => {
  const seen: string[] = [];
  const server = createServer((request, response) => {
    seen.push(request.url ?? '');
    if (request.url === `/release/${assetName}`) response.writeHead(200).end(asset);
    else response.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise<void>((done) => server.close(() => done())));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return { release: `http://127.0.0.1:${address.port}/release`, seen };
};

const tree = async (t: test.TestContext, files: unknown = [image]): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), 'media-images-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(dirname(join(root, IMAGES_MANIFEST)), { recursive: true });
  await writeFile(join(root, IMAGES_MANIFEST), JSON.stringify(files));
  return root;
};

const place = async (root: string, bytes: Buffer): Promise<void> => {
  await mkdir(dirname(join(root, PATH)), { recursive: true });
  await writeFile(join(root, PATH), bytes);
};

await test('a missing image is fetched to its path, the next run needs no network', async (t) => {
  const { release, seen } = await serve(t, PICTURE);
  const root = await tree(t);
  assert.deepEqual(await fetchMediaImages(root, release), { fetched: 1, present: 0 });
  assert.deepEqual(await readFile(join(root, PATH)), PICTURE);
  assert.deepEqual(await fetchMediaImages(root, release), { fetched: 0, present: 1 });
  assert.deepEqual(seen, [`/release/${assetName}`]);
});

await test('other bytes in the release are refused and nothing is written', async (t) => {
  const { release } = await serve(t, Buffer.from('synthetic pictur3'));
  const root = await tree(t);
  await assert.rejects(fetchMediaImages(root, release), /does not match the manifest/u);
  await assert.rejects(readFile(join(root, PATH)), /ENOENT/u);
});

await test('a changed local file fails the run and is left as it is', async (t) => {
  const { release, seen } = await serve(t, PICTURE);
  const root = await tree(t);
  await place(root, Buffer.from('a new picture'));
  await assert.rejects(fetchMediaImages(root, release), /differs from .*media-images\.json/u);
  assert.equal(await readFile(join(root, PATH), 'utf8'), 'a new picture');
  assert.deepEqual(seen, []);
});

await test('an asset the release does not have is a failure that names the file', async (t) => {
  const { release } = await serve(t, PICTURE);
  const root = await tree(t, [{ ...image, path: 'video/film/absent.jpg' }]);
  await assert.rejects(
    fetchMediaImages(root, release),
    /^Error: video\/film\/absent\.jpg: HTTP 404/u,
  );
});

await test('a manifest path cannot leave the repository', async (t) => {
  for (const path of ['../outside.jpg', 'video/../../outside.jpg', '/outside.jpg'])
    await assert.rejects(readImagesManifest(await tree(t, [{ ...image, path }])), /needs a list/u);
});

await test('every listed image has the released bytes in the repository and a content name', async () => {
  const listed = await readImagesManifest(process.cwd());
  for (const entry of listed) {
    assert.ok(imageUrl(entry).startsWith(`${IMAGES_RELEASE}/${entry.sha256.slice(0, 12)}-`));
    const bytes = await readFile(entry.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, entry.path);
    assert.equal(bytes.length, entry.size, entry.path);
  }
});
