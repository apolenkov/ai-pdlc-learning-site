import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import {
  type LocalizedCaptionAsset,
  readLocalizedCaptionAsset,
  sha256,
} from '../../release/video-manifest.ts';
import type { CaptionLanguage, Edition } from './caption-delivery-types.ts';

export const CAPTION_MANIFEST = 'video/captions-delivery-manifest.json';
export type CaptionPins = Record<string, Record<CaptionLanguage, LocalizedCaptionAsset>>;

const absent = (error: NodeJS.ErrnoException): undefined => {
  if (error.code === 'ENOENT') return undefined;
  throw error;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export const pinCaptionEdition = (edition: Edition): CaptionPins[string] => {
  const pin = ({ file, bytes }: Edition[CaptionLanguage]) => ({
    file,
    size: bytes.length,
    sha256: sha256(bytes),
  });
  return { ru: pin(edition.ru), en: pin(edition.en), he: pin(edition.he) };
};

export const readCaptionPins = async (root: string): Promise<CaptionPins | undefined> => {
  const source = await readFile(resolve(root, CAPTION_MANIFEST), 'utf8').catch(absent);
  if (source === undefined) return undefined;
  const parsed: unknown = JSON.parse(source);
  assert.ok(isRecord(parsed), 'Invalid caption delivery manifest');
  return Object.fromEntries(
    Object.entries(parsed).map(([sha, tracks]) => {
      assert.ok(/^[a-f0-9]{64}$/u.test(sha) && isRecord(tracks), 'Invalid caption video digest');
      return [
        sha,
        {
          ru: readLocalizedCaptionAsset(tracks.ru),
          en: readLocalizedCaptionAsset(tracks.en),
          he: readLocalizedCaptionAsset(tracks.he),
        },
      ];
    }),
  );
};
