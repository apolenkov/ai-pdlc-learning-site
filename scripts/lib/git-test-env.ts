import { execFileSync } from 'node:child_process';

const isGitVariable = (name: string): boolean => name.startsWith('GIT_');

// Importing this module drops the GIT_* variables of the caller from the process, so git calls that
// name no environment, and the programs a test starts, stay in the scratch repository too.
for (const name of Object.keys(process.env).filter(isGitVariable)) {
  Reflect.deleteProperty(process.env, name);
}

/** Run one git command in a scratch repository using the isolated test environment. */
export const gitCommand = (cwd: string, ...args: string[]): string =>
  execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    env: isolatedGitEnv(),
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

/**
 * The environment for the git commands a test runs in a scratch repository.
 *
 * A git hook, a wrapper script or the shell may pass GIT_DIR or GIT_INDEX_FILE on. With GIT_DIR every
 * git command works on that repository, whatever its working directory or `git -C`: a scratch
 * `git commit` lands on its checked-out branch, `git config` writes a test identity into it, and for
 * a linked worktree `git init` sets `core.bare = true`. With GIT_INDEX_FILE the scratch commands
 * write into that index. The helper
 * drops every GIT_* variable and pins the configuration (no system or global file, no global ignore
 * file, no prompts), so neither the caller nor the settings of the machine (signing, default branch,
 * hooks path, ignored files) can change what a test sees.
 */
export const isolatedGitEnv = (base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(Object.entries(base).filter(([name]) => !isGitVariable(name))),
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
  // The global ignore file (~/.config/git/ignore) is read without a configuration file, so a
  // machine that ignores .env or node_modules would change `git status` and `git check-ignore`.
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'core.excludesFile',
  GIT_CONFIG_VALUE_0: '/dev/null',
  GIT_TERMINAL_PROMPT: '0',
});
