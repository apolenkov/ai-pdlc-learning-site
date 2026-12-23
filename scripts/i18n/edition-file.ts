import { isRussianEdition } from './edition/hooks.ts';
import { localizedFile } from './edition/source.ts';

/**
 * The file to publish as `path`: the Russian edition has its own text of some documents and drawings.
 * The hooks skip the `edition` folder, so this module lives outside it.
 */
export const editionFile = (path: string): string =>
  isRussianEdition(import.meta.url) ? localizedFile(path) : path;
