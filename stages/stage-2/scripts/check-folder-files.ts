// Checks that a folder holds at most 12 TypeScript files directly.
import { readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

const MAX_TS_FILES_PER_FOLDER = 12;
const skippedDirectories = new Set([".git", "node_modules"]);

interface OversizedFolder {
  path: string;
  files: number;
}

const displayFolder = (root: string, directory: string): string => {
  const path = relative(root, directory).split(sep).join("/");
  return path === "" ? "." : path;
};

const tsFileCount = (directory: string): number =>
  readdirSync(directory, { withFileTypes: true }).filter(
    (entry) => entry.isFile() && entry.name.endsWith(".ts"),
  ).length;

const childDirectories = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !skippedDirectories.has(entry.name))
    .map((entry) => resolve(directory, entry.name));

const scanFolders = (root: string, directory: string): OversizedFolder[] => {
  const files = tsFileCount(directory);
  const current =
    files > MAX_TS_FILES_PER_FOLDER ? [{ path: displayFolder(root, directory), files }] : [];
  const children = childDirectories(directory).flatMap((child) => scanFolders(root, child));
  return [...current, ...children];
};

/** Folders in `root` whose direct `.ts` files exceed the limit. */
export function foldersOverLimit(root: string): string[] {
  return scanFolders(root, root)
    .map(
      ({ path, files }) =>
        `${path}: ${String(files)} .ts files (maximum ${String(MAX_TS_FILES_PER_FOLDER)})`,
    )
    .toSorted();
}

const main = (): void => {
  const root = resolve(import.meta.dirname, "..");
  const problems = foldersOverLimit(root);
  if (problems.length > 0) {
    console.error(
      `Too many .ts files in a folder (maximum ${String(MAX_TS_FILES_PER_FOLDER)}):\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    );
    process.exit(1);
  }
  console.log(`ok   folders (maximum ${String(MAX_TS_FILES_PER_FOLDER)} .ts files)`);
};

if (import.meta.main) main();
