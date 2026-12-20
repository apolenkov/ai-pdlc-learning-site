import { execFileSync } from "node:child_process";

function changedPaths(...options: string[]): string[] {
  return execFileSync("git", ["diff", "--name-only", "-z", ...options], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
}

const unstaged = new Set(changedPaths());
const partial = changedPaths("--cached").find((file) => unstaged.has(file));
if (partial !== undefined) {
  process.stderr.write(
    `Partially staged file: ${partial}. Stage the whole file or set aside edits.\n`,
  );
  process.exit(1);
}
