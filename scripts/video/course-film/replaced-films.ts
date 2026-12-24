// The first renders of the lesson and landing films. Their players now open the course films, so the build
// still verifies the downloaded files and uses them to assemble the pages, but does not publish them.
// All of them stay in the media release. The posters of the replaced lesson films go the same way:
// no page of the public site names them.
import { rm } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

import { GUIDE_VIDEOS, readVideoManifest } from '../player/guide-video/guide-video.ts';
import { LANDING_VIDEO, readLandingVideoManifest } from '../player/landing/landing-video.ts';
import { isOnPages } from '../player/pages/films-off-pages.ts';

interface Renders {
  file: string;
  localized?: { en?: { video?: { file: string } } };
}

/** Both renders of a film: the original one and the English one, when there is one. */
const renders = ({ file, localized }: Renders): string[] => {
  const english = localized?.en?.video?.file;
  return english === undefined ? [file] : [file, english];
};

async function replacedFilms(root: string): Promise<string[]> {
  const files = new Set<string>();
  for (const spec of GUIDE_VIDEOS) {
    const names = [...renders(await readVideoManifest(root, spec)), basename(spec.poster)];
    for (const name of names) files.add(`media/guides/assets/video/${name}`);
  }
  const landing = isOnPages(LANDING_VIDEO) ? renders(await readLandingVideoManifest(root)) : [];
  for (const name of landing) files.add(`${LANDING_VIDEO.outputDir}/${name}`);
  return [...files];
}

export async function dropReplacedFilms(site: string, root: string): Promise<void> {
  for (const file of await replacedFilms(root)) await rm(resolve(site, file), { force: true });
}
