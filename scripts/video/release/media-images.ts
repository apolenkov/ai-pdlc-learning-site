/**
 * Fetches the course images kept in a GitHub release into their repository paths, by
 * media-images.json (path, size, sha256). A file that matches is not touched and needs no network.
 * A file with other bytes is never overwritten: it may be a new picture that is not published yet.
 */
import { createHash } from 'node:crypto';
import { link, lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, posix, resolve } from 'node:path';

import { fetchAsset, isEnoent } from './guide-video-fetch-common.ts';

const IMAGE_DEADLINE_MS = 20_000;

export const IMAGES_RELEASE =
  'https://github.com/apolenkov/ai-pdlc-learning-site/releases/download/course-images-v1';
export const IMAGES_MANIFEST = 'scripts/video/release/media-images.json';

export interface MediaImage {
  readonly path: string;
  readonly sha256: string;
  readonly size: number;
}

const digest = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const matches = (bytes: Uint8Array, image: MediaImage): boolean =>
  bytes.length === image.size && digest(bytes) === image.sha256;

/** Release assets are named by content: <first 12 hex of sha256>-<file>. */
export const imageUrl = (image: MediaImage, release = IMAGES_RELEASE): string =>
  `${release}/${image.sha256.slice(0, 12)}-${basename(image.path)}`;

const isImage = (value: unknown): value is MediaImage => {
  if (typeof value !== 'object' || value === null) return false;
  if (!('path' in value && 'sha256' in value && 'size' in value)) return false;
  const { path, sha256, size } = value;
  return (
    typeof path === 'string' &&
    path !== '' &&
    !path.endsWith('/') &&
    !isAbsolute(path) &&
    !path.includes('\\') &&
    !/^[a-z]:/iu.test(path) &&
    !path.split('/').includes('..') &&
    posix.normalize(path) !== '.' &&
    typeof sha256 === 'string' &&
    /^[0-9a-f]{64}$/u.test(sha256) &&
    typeof size === 'number' &&
    Number.isSafeInteger(size) &&
    size >= 0
  );
};

export const readImagesManifest = async (root: string): Promise<MediaImage[]> => {
  const value: unknown = JSON.parse(await readFile(resolve(root, IMAGES_MANIFEST), 'utf8'));
  if (!Array.isArray(value) || value.length === 0 || !value.every(isImage))
    throw new Error(`${IMAGES_MANIFEST}: needs a list of { path, sha256, size }`);
  const images = value.map((image) => ({ ...image, path: posix.normalize(image.path) }));
  if (new Set(images.map(({ path }) => path)).size !== images.length)
    throw new Error(`${IMAGES_MANIFEST}: a path is listed twice`);
  return images;
};

const readLocal = (path: string): Promise<Uint8Array | undefined> =>
  readFile(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });

/** A missing suffix is safe, but an existing symbolic link cannot be an image or its parent. */
const assertNoLink = async (path: string): Promise<void> => {
  const entry = await lstat(path).catch((error: unknown) => {
    if (isEnoent(error)) return undefined;
    throw error;
  });
  if (entry?.isSymbolicLink()) throw new Error('symbolic link in image path');
};

const checkedTarget = async (root: string, path: string): Promise<string> => {
  let current = root;
  for (const part of path.split('/')) {
    current = join(current, part);
    await assertNoLink(current);
  }
  return current;
};

/** Writes through a temporary folder, so an interrupted run leaves no half file at the path. */
const install = async (root: string, path: string, bytes: Uint8Array): Promise<void> => {
  const target = await checkedTarget(root, path);
  await mkdir(dirname(target), { recursive: true });
  await checkedTarget(root, path);
  const work = await mkdtemp(join(dirname(target), '.image-'));
  try {
    const part = join(work, 'download.part');
    await writeFile(part, bytes);
    await checkedTarget(root, path);
    await link(part, target);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
};

/** Returns true when the file was downloaded, false when it was already in place. */
const fetchImage = async (
  root: string,
  image: MediaImage,
  options: { release: string; timeout: number },
): Promise<boolean> => {
  const target = await checkedTarget(root, image.path);
  const local = await readLocal(target);
  if (local) {
    if (matches(local, image)) return false;
    throw new Error(
      `local file differs from ${IMAGES_MANIFEST}: publish it and update the manifest, or remove it to fetch the released one`,
    );
  }
  const bytes = await fetchAsset(
    imageUrl(image, options.release),
    async (response) => new Uint8Array(await response.arrayBuffer()),
    options.timeout,
  );
  if (!matches(bytes, image)) throw new Error('downloaded file does not match the manifest');
  await install(root, image.path, bytes);
  return true;
};

const PARALLEL = 8;

const fetchOne = async (
  root: string,
  image: MediaImage,
  options: { release: string; timeout: number; failures: string[] },
): Promise<number> => {
  try {
    return Number(await fetchImage(root, image, options));
  } catch (error) {
    options.failures.push(
      `${image.path}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 0;
  }
};

/** Brings every listed image into place; reports all the files that failed, not only the first. */
export const fetchMediaImages = async (
  root: string,
  release = IMAGES_RELEASE,
  timeout = IMAGE_DEADLINE_MS,
): Promise<{ fetched: number; present: number }> => {
  const canonicalRoot = await realpath(root);
  const queue = await readImagesManifest(canonicalRoot);
  const total = queue.length;
  const failures: string[] = [];
  let fetched = 0;
  const worker = async (): Promise<void> => {
    for (let image = queue.shift(); image; image = queue.shift()) {
      const count = await fetchOne(canonicalRoot, image, { release, timeout, failures });
      fetched += count;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (failures.length > 0) throw new Error(failures.sort().join('\n'));
  return { fetched, present: total - fetched };
};

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  try {
    const { fetched, present } = await fetchMediaImages(process.cwd());
    process.stdout.write(`media-images: ${fetched} fetched, ${present} present\n`);
  } catch (error) {
    process.stderr.write(
      `media-images: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  }
}
