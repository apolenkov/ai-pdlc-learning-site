import { readFileSync } from 'node:fs';

import { loadModule } from './load-module.ts';

/*
 * The way back to the English source for a test marked with `russian.ts`: this folder is never read
 * through the Russian edition, so what it imports and reads is the source itself.
 */
export const importEnglishEdition = loadModule;

export const readEnglishSource = (path: string | URL): string => readFileSync(path, 'utf8');
