// Validators for parsed JSON in the audio tools: the shape is asserted, not assumed via a type cast.
import { readFileSync } from 'node:fs';

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isListOf = (value: unknown, type: 'string' | 'number'): boolean =>
  Array.isArray(value) && value.every((item) => typeof item === type);

/** The loudnorm measurement and similar ffmpeg reports: an object of strings only. */
export const isStrings = (value: unknown): value is Record<string, string> =>
  isObject(value) && Object.values(value).every((item) => typeof item === 'string');

export const hasCharacters = (value: unknown): value is { characters: string[] } =>
  isObject(value) && isListOf(value.characters, 'string');

/** Voiceover alignment: the characters and each one's start time. */
export const isAlignment = (
  value: unknown,
): value is { characters: string[]; character_start_times_seconds: number[] } =>
  hasCharacters(value) &&
  'character_start_times_seconds' in value &&
  isListOf(value.character_start_times_seconds, 'number');

/** Same with each character's end time. */
export const isTimedAlignment = (
  value: unknown,
): value is {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
} =>
  isAlignment(value) &&
  'character_end_times_seconds' in value &&
  isListOf(value.character_end_times_seconds, 'number');

/** Parse the text and check the shape; `what` names the source in the error. */
export const parseAs = <T>(text: string, is: (value: unknown) => value is T, what: string): T => {
  const value: unknown = JSON.parse(text);
  if (!is(value)) throw new Error(`${what}: неожиданная форма JSON`);
  return value;
};

export const readAs = <T>(path: string, is: (value: unknown) => value is T): T =>
  parseAs(readFileSync(path, 'utf8'), is, path);
