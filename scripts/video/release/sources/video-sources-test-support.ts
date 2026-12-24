import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

import { fetchSources } from '../fetch-guide-video.ts';
import type { SourcesManifest } from '../video-manifest.ts';
import { sha256 } from '../video-manifest.ts';
import { formatSourcesManifest } from './pack-film-sources.ts';

export const FILM = 'block-i1';

export const assetsOf = (root: string): string => resolve(root, 'video', FILM, 'film/assets');
export const manifestOf = (root: string): string =>
  resolve(root, 'video', FILM, 'sources-manifest.json');
const filmOf = (root: string): string => resolve(root, 'video', FILM);
export const backupOf = (root: string, path: string, bytes: Buffer): string =>
  `${resolve(assetsOf(root), path)}.local-${sha256(bytes).slice(0, 12)}`;

export const tarEntries = (archive: string): string[] => {
  const listed = spawnSync('tar', ['-tf', archive], { encoding: 'utf8' });
  assert.equal(listed.status, 0, listed.stderr);
  return listed.stdout.split('\n').filter(Boolean).sort();
};

export const manifestFor = (
  files: SourcesManifest['files'],
  excluded: SourcesManifest['excluded'] = [],
): SourcesManifest => {
  const digest = sha256(Buffer.from('archive'));
  return {
    file: `${FILM}-sources.tar`,
    sha256: digest,
    size: 1,
    url: `https://example.invalid/${digest.slice(0, 12)}`,
    version: digest.slice(0, 12),
    files,
    excluded,
  };
};

export const writeManifest = async (root: string, manifest: SourcesManifest): Promise<void> => {
  await mkdir(filmOf(root), { recursive: true });
  await writeFile(manifestOf(root), formatSourcesManifest(manifest));
};

export const makeFilm = async (): Promise<string> => {
  const root = await mkdtemp(resolve(tmpdir(), 'pack-film-sources-'));
  const assets = assetsOf(root);
  await mkdir(resolve(assets, 'vo/raw'), { recursive: true });
  await writeFile(resolve(assets, 'vo/raw/block-1.mp3'), Buffer.from('first take'));
  await writeFile(resolve(assets, 'vo/block-2.mp3'), Buffer.from('second take'));
  await writeFile(resolve(assets, 'vo/block-2.alignment.json'), '{}');
  await writeFile(resolve(assets, 'vo/.hidden.mp3'), 'hidden');
  await writeFile(resolve(assets, 'vo/block-2.mp3.local-0123456789ab'), 'backup');
  return root;
};

export const cleanup = async (root: string): Promise<void> => {
  await rm(root, { recursive: true, force: true });
};

/** Run fetchSources on a film where the download must not be requested. */
export const fetchWithoutDownload = async (
  root: string,
): Promise<{ result: string; downloads: number }> => {
  let downloads = 0;
  const result = await fetchSources(
    root,
    () => {
      downloads += 1;
      return Promise.reject(new Error('download must not run'));
    },
    FILM,
  );
  return { result, downloads };
};

export const downloadLocal =
  (archive: string) =>
  async (_url: string, part: string): Promise<void> => {
    await copyFile(archive, part);
  };
