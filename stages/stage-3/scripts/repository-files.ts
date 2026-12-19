import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const skippedDirectories = new Set([".git", "dist", "node_modules"]);

/**
 * Git hooks export GIT_DIR and related variables. Without them git finds the repository from the
 * working directory, so a check run from a hook reads the root it was given and no other.
 */
export const gitEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (skippedDirectories.has(entry.name)) return [];
    const absolute = resolve(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

function gitListedFiles(root: string): string | undefined {
  try {
    return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      cwd: root,
      env: gitEnvironment,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return undefined;
  }
}

/**
 * Files that can reach a commit: tracked plus untracked but not ignored, so local reports such as
 * coverage/ do not fail the checks. This also holds for a project kept as a subfolder of a larger
 * checkout. Outside git, or when git lists nothing, every file counts: a folder that an enclosing
 * checkout ignores (an unpacked archive in dist/) would otherwise pass without being read. If git
 * lists anything, its list is the answer. An ignored file reaches a commit only through
 * git add --force, and then git lists it, so one force-added file inside an ignored folder makes
 * git's list the answer and the rest of that folder is not read.
 */
export function listRepositoryFiles(root: string): string[] {
  const listed = gitListedFiles(root);
  if (listed === undefined || listed === "") return walk(root);
  return (
    listed
      .split("\0")
      .filter(Boolean)
      .map((name) => resolve(root, name))
      // The index may still list a path that is now deleted or replaced by a folder.
      .filter((file) => statSync(file, { throwIfNoEntry: false })?.isFile() === true)
  );
}
