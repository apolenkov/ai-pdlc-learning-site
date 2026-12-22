/**
 * Fetches the course images kept in a GitHub release into their repository paths, by
 * media-images.json (path, size, sha256). A file that matches is not touched and needs no network.
 * A file with other bytes is never overwritten: it may be a new picture that is not published yet.
 */
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, normalize, resolve } from 'node:path';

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
    !isAbsolute(path) &&
    !normalize(path).startsWith('..') &&
    typeof sha256 === 'string' &&
    /^[0-9a-f]{64}$/u.test(sha256) &&
    Number.isSafeInteger(size)
  );
};

export const readImagesManifest = async (root: string): Promise<MediaImage[]> => {
  const value: unknown = JSON.parse(await readFile(resolve(root, IMAGES_MANIFEST), 'utf8'));
  if (!Array.isArray(value) || value.length === 0 || !value.every(isImage))
    throw new Error(`${IMAGES_MANIFEST}: needs a list of { path, sha256, size }`);
  if (new Set(value.map(({ path }) => path)).size !== value.length)
    throw new Error(`${IMAGES_MANIFEST}: a path is listed twice`);
  return value;
};

const readLocal = (path: string): Promise<Uint8Array | undefined> =>
  readFile(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });

/** Writes through a temporary folder, so an interrupted run leaves no half file at the path. */
const install = async (target: string, bytes: Uint8Array): Promise<void> => {
  await mkdir(dirname(target), { recursive: true });
  const work = await mkdtemp(join(dirname(target), '.image-'));
  try {
    const part = join(work, 'download.part');
    await writeFile(part, bytes);
    await rename(part, target);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
};

/** Returns true when the file was downloaded, false when it was already in place. */
const fetchImage = async (root: string, image: MediaImage, release: string): Promise<boolean> => {
  const target = resolve(root, image.path);
  const local = await readLocal(target);
  if (local) {
    if (matches(local, image)) return false;
    throw new Error(
      `local file differs from ${IMAGES_MANIFEST}: publish it and update the manifest, or remove it to fetch the released one`,
    );
  }
  const response = await fetch(imageUrl(image, release), { redirect: 'follow' });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${imageUrl(image, release)}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!matches(bytes, image)) throw new Error('downloaded file does not match the manifest');
  await install(target, bytes);
  return true;
};

const PARALLEL = 8;

/** Brings every listed image into place; reports all the files that failed, not only the first. */
export const fetchMediaImages = async (
  root: string,
  release = IMAGES_RELEASE,
): Promise<{ fetched: number; present: number }> => {
  const queue = await readImagesManifest(root);
  const total = queue.length;
  const failures: string[] = [];
  let fetched = 0;
  const worker = async (): Promise<void> => {
    for (let image = queue.shift(); image; image = queue.shift())
      try {
        if (await fetchImage(root, image, release)) fetched += 1;
      } catch (error) {
        failures.push(`${image.path}: ${error instanceof Error ? error.message : String(error)}`);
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
