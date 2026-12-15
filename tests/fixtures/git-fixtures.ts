import { execFile } from "node:child_process";
import { promisify } from "node:util";

export const run = promisify(execFile);

export async function commitAll(repository: string, message: string): Promise<string> {
  await run("git", ["-C", repository, "add", "."]);
  await run("git", [
    "-C",
    repository,
    "-c",
    "user.name=Course Test",
    "-c",
    "user.email=course@example.invalid",
    "commit",
    "--quiet",
    "-m",
    message,
  ]);
  const { stdout } = await run("git", ["-C", repository, "rev-parse", "HEAD"]);
  return stdout.trim();
}

export async function forEachSequential<T>(
  items: readonly T[],
  action: (item: T) => Promise<void>,
): Promise<void> {
  await items.reduce<Promise<void>>(
    (previous, item) => previous.then(() => action(item)),
    Promise.resolve(),
  );
}
