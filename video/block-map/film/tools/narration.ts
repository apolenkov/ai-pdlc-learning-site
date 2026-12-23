// Narration of the film: one row is one caption in three languages, spoken in Russian and in English.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Alignment } from './vo-normalize.ts';

export const FILM = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BLOCKS = ['0m', '0', '1', '2', '3', '4', '5', '6'] as const;
export const VOICES = ['ru', 'en'] as const;
export const LANGUAGES = ['ru', 'en', 'he'] as const;

export type Block = (typeof BLOCKS)[number];
export type Voice = (typeof VOICES)[number];
export type Language = (typeof LANGUAGES)[number];
export type Row = Readonly<Record<Language, string>>;

/** The Russian voice came first, so it keeps the plain folder name. */
export const voiceDir = (voice: Voice): string =>
  resolve(FILM, voice === 'ru' ? 'assets/vo' : 'assets/vo-en');

export const readNarration = (): Readonly<Record<string, readonly Row[]>> =>
  (JSON.parse as (text: string) => Record<string, Row[]>)(
    readFileSync(resolve(FILM, 'narration.json'), 'utf8'),
  );

export const readAlignment = (voice: Voice, name: string): Alignment =>
  (JSON.parse as (text: string) => Alignment)(
    readFileSync(resolve(voiceDir(voice), `${name}.alignment.json`), 'utf8'),
  );

/** Start and end of every row in the recording, seconds. The recording must say exactly the rows. */
export const rowTimes = (
  rows: readonly Row[],
  voice: Voice,
  align: Alignment,
): { start: number; end: number }[] => {
  const spoken = rows.map((row) => row[voice]);
  if (spoken.join(' ') !== align.characters.join(''))
    throw new Error(`The ${voice} recording and narration.json differ: ${spoken[0] ?? 'no rows'}`);
  let at = 0;
  return spoken.map((text) => {
    const first = at;
    const last = first + text.length - 1;
    at = last + 2;
    return {
      start: align.character_start_times_seconds[first] ?? 0,
      end: align.character_end_times_seconds[last] ?? 0,
    };
  });
};
