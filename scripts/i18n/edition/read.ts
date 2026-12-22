import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isCourseSource, localizedFile, localizedSource } from './source.ts';

type Options = BufferEncoding | Readonly<{ encoding?: BufferEncoding | null }> | null | undefined;

const encodingOf = (options: Options): BufferEncoding | undefined =>
  (typeof options === 'string' ? options : options?.encoding) ?? undefined;

const filePath = (path: string | URL): string =>
  localizedFile(resolve(path instanceof URL ? fileURLToPath(path) : path));

const convert = (path: string, bytes: Buffer, options: Options): Buffer | string => {
  const encoding = encodingOf(options);
  const content = isCourseSource(path)
    ? Buffer.from(localizedSource(path, bytes.toString('utf8')))
    : bytes;
  return encoding ? content.toString(encoding) : content;
};

export const localizedContentSync = (
  path: string | URL,
  options: Options,
  read: (path: string) => Buffer,
): Buffer | string => {
  const file = filePath(path);
  return convert(file, read(file), options);
};

export const localizedContent = async (
  path: string | URL,
  options: Options,
  read: (path: string) => Promise<Buffer>,
): Promise<Buffer | string> => {
  const file = filePath(path);
  return convert(file, await read(file), options);
};
