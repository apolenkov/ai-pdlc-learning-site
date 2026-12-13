import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';

import { generated, targets } from '../../video/_shared/build-kit.mjs';
import { filmCopies, ROOT as COPIES_ROOT } from '../../video/_shared/film-copies.mjs';
import { copies, termsFilms } from '../../video/_shared/sync.mjs';

export type FilmGenerator = 'build-captions' | 'make-vtt' | 'build';

export const hasTerms = (name: string): boolean => termsFilms()[name] !== undefined;

/** Генератор дорожки ролика: свой файл в Git или общий make-vtt из video/_shared. */
export const generatorOf = (name: string, tracked: Set<string>): FilmGenerator | undefined => {
  const film = `video/${name}/film`;
  if (tracked.has(`${film}/tools/build-captions.mjs`)) return 'build-captions';
  if (tracked.has(`${film}/tools/make-vtt.mjs`)) return 'make-vtt';
  if (tracked.has(`${film}/tools/build.mjs`)) return 'build';
  // make-vtt.mjs живёт один раз в video/_shared; ролик с дорожкой и словарём собирает её оттуда.
  if (termsFilms()[name] !== undefined) return 'make-vtt';
  return undefined;
};

/** Материализует общие файлы ролика в его копию так же, как `npm run video:prepare`. */
export const materializeShared = async (name: string, film: string): Promise<void> => {
  const own = resolve(COPIES_ROOT.video, name, 'film');
  const all = [
    ...copies().filter((item) => item.film === name),
    ...filmCopies()
      .filter((item) => item.film === name && item.target.startsWith(`${own}/`))
      .map((item) => ({ source: item.source, rel: relative(own, item.target) })),
  ];
  for (const copy of all) {
    const target = join(film, copy.rel);
    await mkdir(dirname(target), { recursive: true });
    await cp(copy.source, target);
  }
  if (targets().includes(name)) {
    await mkdir(join(film, 'kit'), { recursive: true });
    await writeFile(join(film, 'kit/kit.js'), generated(name));
  }
};
