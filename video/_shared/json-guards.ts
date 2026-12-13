// Проверки разобранного JSON для инструментов звука: форма подтверждается, а не приписывается приведением типа.
import { readFileSync } from 'node:fs';

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isListOf = (value: unknown, type: 'string' | 'number'): boolean =>
  Array.isArray(value) && value.every((item) => typeof item === type);

/** Замер loudnorm и подобные отчёты ffmpeg: объект из одних строк. */
export const isStrings = (value: unknown): value is Record<string, string> =>
  isObject(value) && Object.values(value).every((item) => typeof item === 'string');

export const hasCharacters = (value: unknown): value is { characters: string[] } =>
  isObject(value) && isListOf(value.characters, 'string');

/** Alignment озвучки: символы и время начала каждого. */
export const isAlignment = (
  value: unknown,
): value is { characters: string[]; character_start_times_seconds: number[] } =>
  hasCharacters(value) &&
  'character_start_times_seconds' in value &&
  isListOf(value.character_start_times_seconds, 'number');

/** То же с временем конца каждого символа. */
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

/** Разобрать текст и проверить форму; `what` называет источник в ошибке. */
export const parseAs = <T>(text: string, is: (value: unknown) => value is T, what: string): T => {
  const value: unknown = JSON.parse(text);
  if (!is(value)) throw new Error(`${what}: неожиданная форма JSON`);
  return value;
};

export const readAs = <T>(path: string, is: (value: unknown) => value is T): T =>
  parseAs(readFileSync(path, 'utf8'), is, path);
