import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { posix, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';

import { hashFile } from './video-manifest.ts';

export const SHORT_HASH_LENGTH = 12;

/** Removes a finished work directory. */
export type RemoveDirectory = (dir: string) => Promise<void>;

/** The ordinary deletion; a test passes one that throws, so a denied cleanup is proven everywhere. */
export const removeDirectory: RemoveDirectory = (dir) => rm(dir, { recursive: true, force: true });

/** The injectable file work of a fetch: how bytes arrive and how the work directory goes away. */
export interface FetchTools {
  readonly downloadFile: typeof download;
  readonly remove: RemoveDirectory;
}

/** Streams a release asset into `part` over plain HTTPS (public repository, no token); throws on failure. */
export const download = async (urlText: string, part: string): Promise<void> => {
  const response = await fetch(new URL(urlText), { redirect: 'follow' });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  await pipeline(response.body, createWriteStream(part));
};

export const errorText = (error: unknown): string =>
  String(error instanceof Error ? error.message : error).replace(/[\r\n]+/gu, ' ');

export const isEnoent = (error: unknown): boolean =>
  error !== null && typeof error === 'object' && 'code' in error && error.code === 'ENOENT';

export const existingHash = async (path: string): Promise<string | undefined> => {
  try {
    return await hashFile(path);
  } catch (error) {
    if (isEnoent(error)) return undefined;
    throw error;
  }
};

export const matches = async (path: string, sha256: string): Promise<boolean> =>
  (await existingHash(path)) === sha256;

const portablePath = (path: string): string => path.split(sep).join('/');
export const normalizePortablePath = (path: string): string => {
  const normalized = posix.normalize(portablePath(path)).replace(/\/+$/u, '');
  return normalized === '.' ? '' : normalized;
};
