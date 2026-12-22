import { readFileSync } from 'node:fs';

/** The file, or undefined when there is none: one call, so nothing can change between a check and the read. */
export const readIfExists = (path: string): Buffer | undefined => {
  try {
    return readFileSync(path);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
};
