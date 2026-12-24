import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { assertSourcesRestored, missingSources } from '../../../../video/sources-restored.ts';
import { fetchSources } from '../fetch-guide-video.ts';
import { sha256 } from '../video-manifest.ts';
import { packFilmSources } from './pack-film-sources.ts';
import * as filmTest from './video-sources-test-support.ts';

await test('pack, then fetchSources restores the same bytes', async () => {
  const root = await filmTest.makeFilm();
  try {
    const packed = await packFilmSources(root, filmTest.FILM);
    assert.deepEqual(
      packed.manifest.files.map((file) => file.path),
      ['vo/block-2.mp3', 'vo/raw/block-1.mp3'],
    );
    const first = await readFile(resolve(filmTest.assetsOf(root), 'vo/raw/block-1.mp3'));
    const second = await readFile(resolve(filmTest.assetsOf(root), 'vo/block-2.mp3'));
    await rm(filmTest.assetsOf(root), { recursive: true, force: true });
    const result = await fetchSources(root, filmTest.downloadLocal(packed.archive), filmTest.FILM);
    assert.equal(result, 'fetched');
    assert.deepEqual(await readFile(resolve(filmTest.assetsOf(root), 'vo/raw/block-1.mp3')), first);
    assert.deepEqual(await readFile(resolve(filmTest.assetsOf(root), 'vo/block-2.mp3')), second);
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('pack fails when a file from the existing manifest is missing', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'pack-film-sources-'));
  try {
    const assets = filmTest.assetsOf(root);
    await mkdir(resolve(assets, 'vo'), { recursive: true });
    await writeFile(resolve(assets, 'vo/keep.mp3'), Buffer.from('keep'));
    await filmTest.writeManifest(
      root,
      filmTest.manifestFor([{ path: 'vo/gone.mp3', sha256: sha256(Buffer.from('gone')) }]),
    );
    await assert.rejects(packFilmSources(root, filmTest.FILM), /vo\/gone\.mp3/u);
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('fetchSources keeps a differing local file as .local-…', async () => {
  const root = await filmTest.makeFilm();
  try {
    const packed = await packFilmSources(root, filmTest.FILM);
    const target = resolve(filmTest.assetsOf(root), 'vo/raw/block-1.mp3');
    const local = Buffer.from('new local take');
    await writeFile(target, local);
    const result = await fetchSources(root, filmTest.downloadLocal(packed.archive), filmTest.FILM);
    assert.equal(result, 'fetched');
    const kept = `${target}.local-${sha256(local).slice(0, 12)}`;
    assert.deepEqual(await readFile(kept), local);
    assert.deepEqual(await readFile(target), Buffer.from('first take'));
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('fetchSources retires stale request ids after restoring sources', async () => {
  const root = await filmTest.makeFilm();
  const asset = (name: string): string => resolve(filmTest.assetsOf(root), name);
  try {
    const sidecar = Buffer.from('{"alignment":true}');
    const requestId = Buffer.from('request-1');
    await writeFile(asset('block-1.alignment.json'), sidecar);
    await writeFile(asset('block-1.request-id'), requestId);
    await filmTest.writeManifest(
      root,
      filmTest.manifestFor([
        { path: 'block-1.alignment.json', sha256: sha256(sidecar) },
        { path: 'block-1.request-id', sha256: sha256(requestId) },
      ]),
    );
    const packed = await packFilmSources(root, filmTest.FILM);
    const expected = [
      'block-1.alignment.json',
      'block-1.request-id',
      'vo/block-2.mp3',
      'vo/raw/block-1.mp3',
    ];
    assert.deepEqual(
      packed.manifest.files.map((file) => file.path),
      expected,
    );
    assert.deepEqual(filmTest.tarEntries(packed.archive), expected);

    // The archive and manifest above are built before stale files appear locally.
    const staleRoot = Buffer.from('stale root');
    const staleNested = Buffer.from('stale nested');
    const recId = Buffer.from('rec id');
    const hiddenId = Buffer.from('hidden id');
    const notes = Buffer.from('notes');
    const neighborId = Buffer.from('neighbor id');
    const neighborSidecar = Buffer.from('neighbor sidecar');
    await writeFile(asset('block-9.request-id'), staleRoot);
    await writeFile(asset('vo/raw/block-4.request-id'), staleNested);
    await mkdir(asset('vo/raw/.hidden'), { recursive: true });
    await writeFile(asset('vo/raw/.hidden/block-5.request-id'), hiddenId);
    await mkdir(asset('rec'), { recursive: true });
    await writeFile(asset('rec/block-8.request-id'), recId);
    await writeFile(asset('notes.txt'), notes);
    const neighbor = resolve(root, 'video/block-i2/film/assets');
    await mkdir(neighbor, { recursive: true });
    await writeFile(resolve(neighbor, 'block-7.request-id'), neighborId);
    await writeFile(resolve(neighbor, 'block-7.alignment.json'), neighborSidecar);

    // Force one manifest audio file to be downloaded from the archive.
    await rm(asset('vo/raw/block-1.mp3'));
    const result = await fetchSources(root, filmTest.downloadLocal(packed.archive), filmTest.FILM);
    assert.equal(result, 'fetched');

    assert.deepEqual(await readFile(asset('vo/raw/block-1.mp3')), Buffer.from('first take'));
    assert.deepEqual(
      await readFile(filmTest.backupOf(root, 'block-9.request-id', staleRoot)),
      staleRoot,
    );
    assert.deepEqual(
      await readFile(filmTest.backupOf(root, 'vo/raw/block-4.request-id', staleNested)),
      staleNested,
    );
    await assert.rejects(readFile(asset('block-9.request-id')), /ENOENT/u);
    await assert.rejects(readFile(asset('vo/raw/block-4.request-id')), /ENOENT/u);
    assert.deepEqual(await readFile(asset('rec/block-8.request-id')), recId);
    assert.deepEqual(await readFile(asset('vo/raw/.hidden/block-5.request-id')), hiddenId);
    assert.deepEqual(await readFile(asset('notes.txt')), notes);
    assert.deepEqual(await readFile(resolve(neighbor, 'block-7.request-id')), neighborId);
    assert.deepEqual(await readFile(resolve(neighbor, 'block-7.alignment.json')), neighborSidecar);
    assert.deepEqual(await readFile(asset('block-1.alignment.json')), sidecar);
    assert.deepEqual(await readFile(asset('block-1.request-id')), requestId);

    const repacked = await packFilmSources(root, filmTest.FILM);
    assert.deepEqual(
      repacked.manifest.files.map((file) => file.path),
      expected,
    );
    assert.deepEqual(filmTest.tarEntries(repacked.archive), expected);
    const archivedRequestId = spawnSync('tar', ['-xOf', repacked.archive, 'block-1.request-id']);
    assert.equal(archivedRequestId.status, 0, archivedRequestId.stderr.toString());
    assert.deepEqual(archivedRequestId.stdout, requestId);
    assert.deepEqual(await readFile(asset('block-1.alignment.json')), sidecar);
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('fetchSources retires stale request ids on the present fast path', async () => {
  const root = await filmTest.makeFilm();
  try {
    await packFilmSources(root, filmTest.FILM);
    const stale = Buffer.from('stale fast-path');
    await writeFile(resolve(filmTest.assetsOf(root), 'block-3.request-id'), stale);
    const { result, downloads } = await filmTest.fetchWithoutDownload(root);
    assert.equal(result, 'present');
    assert.equal(downloads, 0);
    assert.deepEqual(await readFile(filmTest.backupOf(root, 'block-3.request-id', stale)), stale);
    await assert.rejects(
      readFile(resolve(filmTest.assetsOf(root), 'block-3.request-id')),
      /ENOENT/u,
    );
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('a corrupt archive returns skipped and leaves stale request ids unchanged', async () => {
  const root = await filmTest.makeFilm();
  try {
    await packFilmSources(root, filmTest.FILM);
    const stale = Buffer.from('stale nested');
    const stalePath = resolve(filmTest.assetsOf(root), 'vo/raw/block-4.request-id');
    await writeFile(stalePath, stale);
    await rm(resolve(filmTest.assetsOf(root), 'vo/raw/block-1.mp3'));
    const corrupt = resolve(root, 'corrupt.tar');
    await writeFile(corrupt, 'not an archive');
    let downloads = 0;
    const result = await fetchSources(
      root,
      async (_url, part) => {
        downloads += 1;
        await copyFile(corrupt, part);
      },
      filmTest.FILM,
    );
    assert.equal(result, 'skipped');
    assert.equal(downloads, 1);
    assert.deepEqual(await readFile(stalePath), stale);
    await assert.rejects(
      readFile(filmTest.backupOf(root, 'vo/raw/block-4.request-id', stale)),
      /ENOENT/u,
    );
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('an identical .local backup safely retires the active stale request id', async () => {
  const root = await filmTest.makeFilm();
  try {
    await packFilmSources(root, filmTest.FILM);
    const stale = Buffer.from('same stale request');
    const stalePath = resolve(filmTest.assetsOf(root), 'block-3.request-id');
    const backupPath = filmTest.backupOf(root, 'block-3.request-id', stale);
    await writeFile(stalePath, stale);
    await writeFile(backupPath, stale);

    assert.equal(
      await fetchSources(
        root,
        () => Promise.reject(new Error('unexpected download')),
        filmTest.FILM,
      ),
      'present',
    );
    await assert.rejects(readFile(stalePath), { code: 'ENOENT' });
    assert.deepEqual(await readFile(backupPath), stale);
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('an existing different .local backup skips and preserves both files', async () => {
  const root = await filmTest.makeFilm();
  try {
    await packFilmSources(root, filmTest.FILM);
    const stale = Buffer.from('stale backup');
    const existing = Buffer.from('existing backup');
    const stalePath = resolve(filmTest.assetsOf(root), 'block-3.request-id');
    const backup = filmTest.backupOf(root, 'block-3.request-id', stale);
    await writeFile(stalePath, stale);
    await writeFile(backup, existing);
    const { result, downloads } = await filmTest.fetchWithoutDownload(root);
    assert.equal(result, 'skipped');
    assert.equal(downloads, 0);
    assert.deepEqual(await readFile(stalePath), stale);
    assert.deepEqual(await readFile(backup), existing);
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('sources check reports a missing file and passes when all are present', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'pack-film-sources-'));
  try {
    const assets = filmTest.assetsOf(root);
    await mkdir(resolve(assets, 'vo'), { recursive: true });
    const present = Buffer.from('present');
    const later = Buffer.from('present later');
    await writeFile(resolve(assets, 'vo/block-1.mp3'), present);
    await filmTest.writeManifest(
      root,
      filmTest.manifestFor([
        { path: 'vo/block-1.mp3', sha256: sha256(present) },
        { path: 'vo/block-2.mp3', sha256: sha256(later) },
      ]),
    );
    assert.deepEqual(missingSources(filmTest.FILM, root), ['vo/block-2.mp3']);
    assert.throws(
      () => {
        assertSourcesRestored(filmTest.FILM, root);
      },
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /block-i1/u);
        assert.match(error.message, /npm run video:fetch-sources/u);
        return true;
      },
    );
    await writeFile(resolve(assets, 'vo/block-2.mp3'), later);
    assert.deepEqual(missingSources(filmTest.FILM, root), []);
    assert.doesNotThrow(() => {
      assertSourcesRestored(filmTest.FILM, root);
    });
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('pack keeps listed files outside vo*/ and adds new takes', async () => {
  const root = await filmTest.makeFilm();
  try {
    await mkdir(resolve(filmTest.assetsOf(root), 'rec'), { recursive: true });
    await writeFile(resolve(filmTest.assetsOf(root), 'rec/screen.png'), 'frame');
    await filmTest.writeManifest(
      root,
      filmTest.manifestFor([{ path: 'rec/screen.png', sha256: sha256(Buffer.from('frame')) }]),
    );
    const packed = await packFilmSources(root, filmTest.FILM);
    assert.deepEqual(
      packed.manifest.files.map((file) => file.path),
      ['rec/screen.png', 'vo/block-2.mp3', 'vo/raw/block-1.mp3'],
    );
  } finally {
    await filmTest.cleanup(root);
  }
});

await test('pack keeps sources unpublished when the manifest has no address', async () => {
  const root = await filmTest.makeFilm();
  try {
    const kept = filmTest.manifestFor([
      { path: 'vo/block-2.mp3', sha256: sha256(Buffer.from('x')) },
    ]);
    await filmTest.writeManifest(root, kept);
    const published = await readFile(filmTest.manifestOf(root), 'utf8');
    await writeFile(filmTest.manifestOf(root), published.replace(/^ {2}"url": .*\n/mu, ''));
    const packed = await packFilmSources(root, filmTest.FILM);
    assert.equal(packed.manifest.url, undefined);
    assert.doesNotMatch(await readFile(filmTest.manifestOf(root), 'utf8'), /"url"/u);
  } finally {
    await filmTest.cleanup(root);
  }
});
