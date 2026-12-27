import { execFile } from "node:child_process";
import { promisify } from "node:util";

export const run = promisify(execFile);

/**
 * Test Git runs must never inherit GIT_* variables: the pre-commit hook exports GIT_DIR,
 * GIT_INDEX_FILE and friends, and `git init` or a commit here would then write into the
 * checkout that launched the tests instead of into the temporary fixture repository.
 * Importing this module drops them from the process, so calls without `env` are safe too.
 */
Object.keys(process.env)
  .filter((name) => name.startsWith("GIT_"))
  .forEach((name) => {
    Reflect.deleteProperty(process.env, name);
  });

export const gitEnv: NodeJS.ProcessEnv = { ...process.env };

export async function commitAll(repository: string, message: string): Promise<string> {
  await run("git", ["-C", repository, "add", "."], { env: gitEnv });
  await run(
    "git",
    [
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
    ],
    { env: gitEnv },
  );
  const { stdout } = await run("git", ["-C", repository, "rev-parse", "HEAD"], { env: gitEnv });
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
