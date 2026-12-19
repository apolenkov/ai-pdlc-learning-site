// Checks that a folder with TypeScript files holds at most 12 of them (project structure rule).
import { readdir } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";

import { root } from "../config.js";
import { isEntryPoint } from "../entry.js";

const maxFilesPerFolder = 12;
const ignoredDirectories = new Set([".git", ".workspace", "node_modules"]);

async function collectTypeScriptFiles(directory: string): Promise<readonly string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry): Promise<readonly string[]> => {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) {
        return ignoredDirectories.has(entry.name) ? [] : collectTypeScriptFiles(path);
      }
      return entry.isFile() && entry.name.endsWith(".ts") ? [path] : [];
    }),
  );
  return nested.flat();
}

function countByFolder(
  files: readonly string[],
  projectRoot: string,
): Readonly<Record<string, number>> {
  return files.reduce<Record<string, number>>((counts, file) => {
    const folder = relative(projectRoot, dirname(file)).split("\\").join("/");
    return { ...counts, [folder]: (counts[folder] ?? 0) + 1 };
  }, {});
}

export async function findFoldersOverLimit(projectRoot = root): Promise<readonly string[]> {
  const files = await collectTypeScriptFiles(projectRoot);
  const limit = String(maxFilesPerFolder);
  return Object.entries(countByFolder(files, projectRoot))
    .filter(([, count]) => count > maxFilesPerFolder)
    .map(
      ([folder, count]) => `${folder || "."}: ${String(count)} TypeScript files (limit ${limit})`,
    )
    .toSorted();
}

async function main(): Promise<void> {
  const violations = await findFoldersOverLimit();
  if (violations.length > 0) {
    console.error(`structure:check: FAIL\n- ${violations.join("\n- ")}`);
    process.exit(1);
  }
  console.log(
    `structure:check: PASS — every folder has at most ${String(maxFilesPerFolder)} TypeScript files`,
  );
}

if (await isEntryPoint(import.meta.url)) {
  await main();
}
