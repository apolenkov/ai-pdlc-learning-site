import { readFile as read } from 'node:fs/promises';

import { localizedContent } from './read.ts';

export * from 'node:fs/promises';

/** `readFile` for modules of the Russian edition. */
export const readFile = async (path: string | URL, options?: BufferEncoding) =>
  localizedContent(path, options, (file) => read(file));
