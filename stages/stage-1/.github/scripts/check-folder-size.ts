import { readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const MAX_TS_FILES_PER_FOLDER = 12;
const skippedDirectories = new Set([".git", "node_modules"]);

const displayPath = (root: string, directory: string): string =>
  relative(root, directory).split(sep).join("/") || ".";

function folderEntries(directory: string, root: string): { path: string; files: number }[] {
  const entries = readdirSync(directory, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".ts")).length;
  const current = files > 0 ? [{ path: displayPath(root, directory), files }] : [];
  const children = entries
    .filter((entry) => entry.isDirectory() && !skippedDirectories.has(entry.name))
    .flatMap((entry) => folderEntries(resolve(directory, entry.name), root));
  return [...current, ...children];
}

/** Folders in `root` whose direct `.ts` files exceed the limit. */
export function foldersOverLimit(root: string): string[] {
  return folderEntries(root, root)
    .filter(({ files }) => files > MAX_TS_FILES_PER_FOLDER)
    .map(
      ({ path, files }) =>
        `${path}: ${String(files)} .ts files (maximum ${String(MAX_TS_FILES_PER_FOLDER)})`,
    );
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const root = resolve(import.meta.dirname);
  const errors = foldersOverLimit(root);
  if (errors.length > 0) {
    throw new Error(`Too many .ts files in a folder:\n- ${errors.join("\n- ")}`);
  }
  console.log(
    `Folder size check passed: at most ${String(MAX_TS_FILES_PER_FOLDER)} .ts files per folder.`,
  );
}
