import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const hashFile = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const readJson = (path: string): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  assert.ok(isRecord(parsed), `${path}: expected an object`);
  return parsed;
};
