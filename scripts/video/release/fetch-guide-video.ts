import { mkdtemp, rename, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { courseNavigationRow } from '../../site/navigation/site-navigation-contract.ts';
import { COURSE_FILM_VOICES, readCourseFilms } from '../course-film/course-film-catalog.ts';
import { BLOCK_0A, GUIDE_VIDEO_DIR, readVideoManifest } from '../player/guide-video/guide-video.ts';
import { publishedVideos } from '../player/landing/landing-video.ts';
import {
  download,
  errorText,
  type FetchTools,
  matches,
  removeDirectory,
} from './guide-video-fetch-common.ts';
import { fetchSources, sourceBlocks } from './guide-video-sources.ts';
import { hashFile, type VideoAsset, type VideoManifest } from './video-manifest.ts';

export { fetchSources, runSourcesFetch } from './guide-video-sources.ts';
export { retireStaleRequestIds } from './guide-video-stale.ts';

/**
 * Fetches the lesson videos from the GitHub release named in each video-manifest.json into the
 * git-ignored guides/assets/video/ and checks size and sha256. It never runs from tests or hooks, and
 * unavailability of the legacy media is reported as skipped. Fetching the two course film editions
 * for the public site fails on unavailable or invalid files.
 */

async function fetchVideoAsset(
  root: string,
  asset: VideoAsset,
  tools: FetchTools,
): Promise<boolean> {
  const target = resolve(root, GUIDE_VIDEO_DIR, asset.file);
  if ((await matches(target, asset.sha256)) && (await stat(target)).size === asset.size)
    return false;
  const work = await mkdtemp(resolve(dirname(target), '.video-'));
  try {
    const part = resolve(work, 'download.part');
    await tools.downloadFile(asset.url, part);
    const size = (await stat(part)).size;
    if (size !== asset.size || (await hashFile(part)) !== asset.sha256)
      throw new Error(`${asset.file}: downloaded file does not match the manifest (${size} bytes)`);
    await rename(part, target);
    return true;
  } finally {
    // Cleanup must not replace the fetch result or its diagnostic.
    await tools.remove(work).catch(() => undefined);
  }
}

const fetchVideoEdition = async (
  root: string,
  manifest: VideoManifest,
  tools: FetchTools,
): Promise<boolean> => {
  const english = manifest.localized?.en?.video;
  const assets = english ? [manifest, english] : [manifest];
  let fetched = false;
  for (const asset of assets) if (await fetchVideoAsset(root, asset, tools)) fetched = true;
  return fetched;
};

interface VideoFetchTask {
  readonly root: string;
  readonly tools: FetchTools;
  readonly spec?: { readonly manifest: string };
}

/** One video fetch with the tools chosen by the caller: `fetchGuideVideo` uses it with the real ones. */
export const runVideoFetch = async (
  task: VideoFetchTask,
): Promise<'present' | 'fetched' | 'skipped'> => {
  const spec = task.spec ?? BLOCK_0A;
  try {
    const manifest = await readVideoManifest(task.root, spec);
    const fetched = await fetchVideoEdition(task.root, manifest, task.tools);
    return fetched ? 'fetched' : 'present';
  } catch (error) {
    process.stderr.write(
      `fetch-guide-video: skipped, lesson video not available (${errorText(error)})\n`,
    );
    return 'skipped';
  }
};

export const fetchGuideVideo = async (
  root = process.cwd(),
  downloadFile = download,
  spec: { readonly manifest: string } = BLOCK_0A,
): Promise<'present' | 'fetched' | 'skipped'> =>
  runVideoFetch({ root, tools: { downloadFile, remove: removeDirectory }, spec });

const fetchPublishedGuides = async (root: string): Promise<boolean> => {
  for (const spec of publishedVideos()) {
    const result = await fetchGuideVideo(root, download, spec);
    if (result === 'skipped') return false;
    process.stdout.write(`fetch-guide-video: ${result} (${spec.page})\n`);
  }
  return true;
};

const fetchFilmVideo = async (root: string, video: VideoAsset): Promise<void> => {
  const tools: FetchTools = { downloadFile: download, remove: removeDirectory };
  const fetched = await fetchVideoAsset(root, video, tools);
  process.stdout.write(`fetch-guide-video: ${fetched ? 'fetched' : 'present'} (${video.file})\n`);
};

const fetchCourseFilms = async (root: string): Promise<void> => {
  for (const film of await readCourseFilms(root)) {
    for (const voice of COURSE_FILM_VOICES) await fetchFilmVideo(root, film.editions[voice].video);
  }
};

async function fetchPublishedVideos(root: string): Promise<void> {
  const publicSite = courseNavigationRow() === 'public';
  if (!(await fetchPublishedGuides(root))) {
    if (publicSite) process.exitCode = 1;
    return;
  }
  if (!publicSite) return;
  try {
    await fetchCourseFilms(root);
  } catch (error) {
    process.stderr.write(`fetch-guide-video: course film download failed (${errorText(error)})\n`);
    process.exitCode = 1;
  }
}

const fetchAllSources = async (root: string): Promise<void> => {
  for (const block of await sourceBlocks(root)) {
    const result = await fetchSources(root, download, block);
    if (result !== 'skipped') process.stdout.write(`fetch-guide-video: ${result} (${block})\n`);
  }
};

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const root = process.cwd();
  if (process.argv.includes('--sources')) await fetchAllSources(root);
  else await fetchPublishedVideos(root);
}
