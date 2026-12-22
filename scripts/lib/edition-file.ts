import { isRussianEdition } from '../i18n/edition/hooks.ts';
import { localizedFile } from '../i18n/edition/source.ts';

/** The file to publish as `path`: the Russian edition has its own text of some documents and drawings. */
export const editionFile = (path: string): string =>
  isRussianEdition(import.meta.url) ? localizedFile(path) : path;
