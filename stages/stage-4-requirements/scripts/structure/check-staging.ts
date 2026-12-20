import { execFileSync } from "node:child_process";

const outsideIndex = execFileSync(
  "git",
  ["ls-files", "--modified", "--others", "--exclude-standard", "-z", "--", "."],
);
if (outsideIndex.length > 0) {
  process.stderr.write("есть правки вне коммита — застейдж или отложи: git stash -k -u\n");
  process.exit(1);
}
