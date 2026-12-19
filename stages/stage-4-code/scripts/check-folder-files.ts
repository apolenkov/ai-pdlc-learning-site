import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { listRepositoryFiles } from "./repository-files.ts";

const MAX_FILES = 12;

type FolderCount = readonly [folder: string, count: number];

function folderOf(root: string, file: string): string {
  const relativeName = relative(root, dirname(file)).split(sep).join("/");
  return relativeName === "" ? "." : relativeName;
}

function countByFolder(files: readonly string[], root: string): readonly FolderCount[] {
  const counts = files.reduce<Record<string, number>>((result, file) => {
    const folder = folderOf(root, file);
    // The repository root holds project configuration and entry documents, not a code folder.
    if (folder === ".") return result;
    return { ...result, [folder]: (result[folder] ?? 0) + 1 };
  }, {});
  return Object.entries(counts);
}

/** Non-root folders that directly hold more than the allowed number of files. */
export function findOversizedFolders(root: string): string[] {
  return countByFolder(listRepositoryFiles(root), root)
    .filter(([, count]) => count > MAX_FILES)
    .map(([folder, count]) => `${folder}: ${String(count)} files, maximum is ${String(MAX_FILES)}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, "..");
  const errors = findOversizedFolders(root);
  if (errors.length > 0) {
    throw new Error(`Too many files in a folder:\n- ${errors.join("\n- ")}`);
  }
  console.log(
    `Folder file count verified: no non-root folder has more than ${String(MAX_FILES)} files.`,
  );
}
