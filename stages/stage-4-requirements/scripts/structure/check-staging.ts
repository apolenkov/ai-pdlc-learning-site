// Stops a commit while the stage has edits outside the index: typecheck reads the working tree, so it
// would pass code the commit does not contain. Ignored files stay outside this check and `git stash -k -u`
// does not move them; CI covers that case by checking a clean checkout (.github/workflows/stages.yml).
import { execFileSync } from "node:child_process";

const outsideIndex = execFileSync("git", [
  "ls-files",
  "--modified",
  "--others",
  "--exclude-standard",
  "-z",
  "--",
  ".",
]);
if (outsideIndex.length > 0) {
  process.stderr.write("есть правки вне коммита — застейдж или отложи: git stash -k -u\n");
  process.exit(1);
}
