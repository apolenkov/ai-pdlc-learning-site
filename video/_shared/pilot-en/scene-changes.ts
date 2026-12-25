import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export type Changes = Record<string, [string, string][]>;

export interface ScenePart {
  /** Scene part file relative to the film's pilot-en folder, for error messages. */
  part: string;
  /** Scene file relative to the film folder, the target of the replacements. */
  file: string;
  pairs: [string, string][];
}

function isChanges(value: unknown): value is Changes {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every(
      (pairs: unknown) =>
        Array.isArray(pairs) &&
        pairs.every(
          (pair: unknown) =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            pair.every((part: unknown) => typeof part === 'string'),
        ),
    )
  );
}

async function readSceneIndex(pilot: string): Promise<unknown> {
  const text = await readFile(join(pilot, 'scenes.json'), 'utf8').catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  });
  return JSON.parse(text ?? '{}');
}

function toSceneParts(film: string, part: string, data: unknown): ScenePart[] {
  if (!isChanges(data)) throw new Error(`Invalid scene changes for ${film}`);
  return Object.entries(data).map(([file, pairs]) => ({ part, file, pairs }));
}

async function readScenePart(pilot: string, film: string, name: unknown): Promise<ScenePart[]> {
  if (typeof name !== 'string' || !/^[a-z0-9-]+\.json$/.test(name))
    throw new Error(`Invalid scene parts index for ${film}`);
  const data: unknown = JSON.parse(await readFile(join(pilot, 'scenes', name), 'utf8'));
  return toSceneParts(film, join('scenes', name), data);
}

/** Reads the scene changes of a pilot-en film: scenes.json either lists part files or holds the changes itself. */
export async function readSceneParts(pilot: string, film: string): Promise<ScenePart[]> {
  const indexData = await readSceneIndex(pilot);
  if (!Array.isArray(indexData)) return toSceneParts(film, 'scenes.json', indexData);
  const parts: ScenePart[] = [];
  for (const name of indexData) parts.push(...(await readScenePart(pilot, film, name)));
  return parts;
}
