import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';

import { alignments } from '../../../../video/_shared/build-alignment.ts';
import { generated, targets } from '../../../../video/_shared/build-kit.ts';
import { sketchVariants } from '../../../../video/_shared/build-sketch-variants.ts';
import { filmCopies, ROOT as COPIES_ROOT } from '../../../../video/_shared/film-copies.ts';
import { copies, termsFilms } from '../../../../video/_shared/sync.ts';

export type FilmGenerator = 'build-captions' | 'make-vtt' | 'build';

export const hasTerms = (name: string): boolean => termsFilms()[name] !== undefined;

/** Clip track generator: its own file in Git or the shared make-vtt from video/_shared. */
export const generatorOf = (name: string, tracked: Set<string>): FilmGenerator | undefined => {
  const film = `video/${name}/film`;
  if (tracked.has(`${film}/tools/build-captions.ts`)) return 'build-captions';
  if (tracked.has(`${film}/tools/make-vtt.ts`)) return 'make-vtt';
  if (tracked.has(`${film}/tools/build.ts`)) return 'build';
  // make-vtt.ts lives once in video/_shared; a clip with a track and dictionary builds it from there.
  if (termsFilms()[name] !== undefined) return 'make-vtt';
  return undefined;
};

/** Materializes the clip's shared files into its copy just like `npm run video:prepare`. */
export const materializeShared = async (name: string, film: string): Promise<void> => {
  const own = resolve(COPIES_ROOT.video, name, 'film');
  const all = [
    ...copies().filter((item) => item.film === name),
    ...filmCopies()
      .filter((item) => item.film === name && item.target.startsWith(`${own}/`))
      .map((item) => ({ source: item.source, rel: relative(own, item.target) })),
  ];
  // Generated sources are not in Git: a fresh clone has none on disk either.
  const built = new Map(
    [...sketchVariants(COPIES_ROOT.shared), ...alignments()].map((item) => [item.path, item.text]),
  );
  // The clip's own concatenated alignment is not copied from Git but built.
  for (const item of alignments())
    if (item.path.startsWith(`${own}/`))
      all.push({ source: item.path, rel: relative(own, item.path) });
  for (const copy of all) {
    const target = join(film, copy.rel);
    await mkdir(dirname(target), { recursive: true });
    const text = built.get(copy.source);
    if (text === undefined) await cp(copy.source, target);
    else await writeFile(target, text);
  }
  if (targets().includes(name)) {
    await mkdir(join(film, 'kit'), { recursive: true });
    await writeFile(join(film, 'kit/kit.js'), generated(name));
  }
};
