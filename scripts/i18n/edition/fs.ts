import { readFileSync as read } from 'node:fs';

import { localizedContentSync } from './read.ts';

export * from 'node:fs';

/** `readFileSync` for modules of the Russian edition. */
export const readFileSync = (path: string | URL, options?: BufferEncoding) =>
  localizedContentSync(path, options, (file) => read(file));
