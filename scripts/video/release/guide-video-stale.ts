import type { Dirent } from 'node:fs';
import { copyFile, readdir, rename, rm } from 'node:fs/promises';
import { relative, resolve } from 'node:path';

import {
  errorText,
  existingHash,
  isEnoent,
  normalizePortablePath,
  SHORT_HASH_LENGTH,
} from './guide-video-fetch-common.ts';

const staleRequestIdPattern = /^block-.*\.request-id$/u;

const collectStaleRequestIds = async (directory: string, found: string[]): Promise<void> => {
  const entries = await readdir(directory, { withFileTypes: true });
  await collectStaleEntries(directory, entries, found);
};

const collectStaleEntries = async (
  directory: string,
  entries: readonly Dirent[],
  found: string[],
): Promise<void> => {
  for (const entry of entries.filter((item) => !item.name.startsWith('.')))
    await collectStaleEntry(directory, entry, found);
};

const collectStaleEntry = async (
  directory: string,
  entry: Dirent,
  found: string[],
): Promise<void> => {
  const path = resolve(directory, entry.name);
  if (entry.isDirectory()) {
    await collectStaleRequestIds(path, found);
    return;
  }
  if (entry.isFile() && staleRequestIdPattern.test(entry.name)) found.push(path);
};

export interface StaleRetirement {
  readonly path: string;
  readonly relativePath: string;
  readonly backup: string;
  readonly backupMatches: boolean;
}

const listTargetEntries = async (target: string): Promise<Dirent[]> => {
  try {
    return await readdir(target, { withFileTypes: true });
  } catch (error) {
    if (isEnoent(error)) return [];
    throw error;
  }
};

const collectTopEntry = async (target: string, entry: Dirent, stale: string[]): Promise<void> => {
  const path = resolve(target, entry.name);
  if (entry.isFile() && staleRequestIdPattern.test(entry.name)) {
    stale.push(path);
    return;
  }
  if (entry.isDirectory() && entry.name.startsWith('vo')) {
    await collectStaleRequestIds(path, stale);
  }
};

const collectTopStale = async (
  target: string,
  entries: readonly Dirent[],
  stale: string[],
): Promise<void> => {
  for (const entry of entries) await collectTopEntry(target, entry, stale);
};

const planStaleItem = async (
  target: string,
  path: string,
  manifested: ReadonlySet<string>,
): Promise<StaleRetirement | undefined> => {
  const relativePath = normalizePortablePath(relative(target, path));
  if (manifested.has(relativePath)) return undefined;
  const hash = await existingHash(path);
  if (hash === undefined) return undefined;
  const backup = `${relativePath}.local-${hash.slice(0, SHORT_HASH_LENGTH)}`;
  const backupHash = await existingHash(resolve(target, backup)).catch((error: unknown) => {
    throw new Error(
      `cannot retire ${relativePath}: ${backup} is not usable (${errorText(error)})`,
      { cause: error },
    );
  });
  if (backupHash !== undefined && backupHash !== hash)
    throw new Error(`cannot retire ${relativePath}: ${backup} already exists`);
  return { path, relativePath, backup, backupMatches: backupHash === hash };
};

/**
 * Plans the move of stale request-id files out of the active tree without touching the disk. Only
 * the assets root and top-level vo* directories are scanned; rec/, hidden directories and other
 * films' assets are left alone.
 */
export const planStaleRequestIds = async (
  target: string,
  manifestPaths: ReadonlySet<string>,
): Promise<StaleRetirement[]> => {
  const entries = await listTargetEntries(target);
  const stale: string[] = [];
  await collectTopStale(target, entries, stale);
  const manifested = new Set(Array.from(manifestPaths, normalizePortablePath));
  const pending: StaleRetirement[] = [];
  for (const path of stale) {
    const item = await planStaleItem(target, path, manifested);
    if (item) pending.push(item);
  }
  return pending;
};

export type RenameFile = (from: string, to: string) => Promise<void>;

const retireStaleItem = async (
  target: string,
  item: StaleRetirement,
  renameFile: RenameFile,
): Promise<void> => {
  if (item.backupMatches) await rm(item.path);
  else await renameFile(item.path, resolve(target, item.backup));
};

const rollbackItem = async (
  target: string,
  item: StaleRetirement,
  renameFile: RenameFile,
): Promise<void> => {
  if (item.backupMatches) await copyFile(resolve(target, item.backup), item.path);
  else await renameFile(resolve(target, item.backup), item.path);
};

const rollbackRetired = async (
  target: string,
  completed: readonly StaleRetirement[],
  renameFile: RenameFile,
): Promise<string[]> => {
  const failures: string[] = [];
  for (const item of [...completed].reverse()) {
    try {
      await rollbackItem(target, item, renameFile);
    } catch (rollbackError) {
      failures.push(`${item.relativePath}: ${errorText(rollbackError)}`);
    }
  }
  return failures;
};

export const applyStaleRetirement = async (
  target: string,
  pending: readonly StaleRetirement[],
  renameFile: RenameFile = rename,
): Promise<void> => {
  const completed: StaleRetirement[] = [];
  try {
    for (const item of pending) {
      await retireStaleItem(target, item, renameFile);
      completed.push(item);
      process.stderr.write(
        `fetch-guide-video: retired stale ${item.relativePath} as ${item.backup}\n`,
      );
    }
  } catch (error) {
    const rollbackFailures = await rollbackRetired(target, completed, renameFile);
    if (rollbackFailures.length > 0)
      throw new Error(`${errorText(error)}; rollback failed for ${rollbackFailures.join('; ')}`, {
        cause: error,
      });
    throw error;
  }
};

/** Moves stale request-id files out of the active tree, rolling back a partial move. */
export const retireStaleRequestIds = async (
  target: string,
  manifestPaths: ReadonlySet<string>,
  renameFile: RenameFile = rename,
): Promise<void> => {
  const pending = await planStaleRequestIds(target, manifestPaths);
  await applyStaleRetirement(target, pending, renameFile);
};
