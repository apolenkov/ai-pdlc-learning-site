import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { posix, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';

import { releaseAssetUrl } from './media-release.ts';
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

const VIDEO_DEADLINE_MS = 120_000;
const ATTEMPTS = 2;

const SERVER_ERROR = 500;
const TOO_MANY_REQUESTS = 429;

const canRetry = (error: unknown): boolean =>
  !(error instanceof Error && 'status' in error && typeof error.status === 'number') ||
  error.status >= SERVER_ERROR ||
  error.status === TOO_MANY_REQUESTS;

const readResponse = async (url: string, signal: AbortSignal): Promise<Response> => {
  const response = await fetch(url, { redirect: 'follow', signal });
  if (response.ok) return response;
  await response.body?.cancel();
  throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
};

const deadlineError = (error: unknown, signal: AbortSignal, attempt: number): Error => {
  if (signal.aborted)
    return new Error(`asset deadline exceeded after ${attempt} attempts`, { cause: error });
  return error instanceof Error ? error : new Error(String(error));
};

type Attempt<T> = { ok: true; value: T } | { ok: false; error: unknown; signal: AbortSignal };

const fetchAttempt = async <T>(
  url: string,
  consume: (response: Response, signal: AbortSignal) => Promise<T>,
  timeout: number,
): Promise<Attempt<T>> => {
  const signal = AbortSignal.timeout(timeout);
  try {
    return { ok: true, value: await consume(await readResponse(url, signal), signal) };
  } catch (error) {
    return { ok: false, error, signal };
  }
};

/** The same deadline covers response headers, body and the consuming stream. */
export const fetchAsset = async <T>(
  url: string,
  consume: (response: Response, signal: AbortSignal) => Promise<T>,
  timeout: number,
): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    const result = await fetchAttempt(url, consume, timeout);
    if (result.ok) return result.value;
    if (attempt === ATTEMPTS || !canRetry(result.error))
      throw deadlineError(result.error, result.signal, attempt);
  }
};

/** Streams a release asset into `part` over plain HTTPS (public repository, no token); throws on failure. */
export const download = async (
  urlText: string,
  part: string,
  timeout = VIDEO_DEADLINE_MS,
): Promise<void> =>
  fetchAsset(
    releaseAssetUrl(urlText),
    async (response, signal) => {
      if (!response.body) throw new Error('Missing response body');
      await pipeline(response.body, createWriteStream(part), { signal });
    },
    timeout,
  );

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
