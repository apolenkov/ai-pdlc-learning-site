// The pre-push gate. A script job: Lefthook skips a run job when the pushed commits change no file
// (an empty commit), and its message would go out unchecked; a script job runs on every push.
// Lefthook passes the remote name and address as arguments and, with use_stdin, the ref lines Git sends.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export interface Step {
  argv: [string, ...string[]];
  /** The step reads the ref lines of the push on stdin. */
  refs?: true;
}

const script = (name: string, ...args: string[]): Step['argv'] => [
  'node',
  '--experimental-strip-types',
  `scripts/${name}`,
  ...args,
];
const npm = (name: string): Step => ({ argv: ['npm', 'run', name] });
const gitleaks = (...args: string[]): Step => ({ argv: ['gitleaks', ...args] });

/** Every check in the order it runs; the first one that fails stops the push. */
export const gateSteps = (remote: string, address: string, output: string | undefined): Step[] => [
  // Corp-guard checks every outgoing commit before the other checks.
  { argv: script('corp-guard.ts', 'pre-push', remote, address), refs: true },
  gitleaks('git', '--no-banner', '--redact'),
  gitleaks('dir', '--no-banner', '--redact', '.'),
  npm('audit:high'),
  npm('lint'),
  npm('boundaries'),
  npm('format:check'),
  npm('typecheck'),
  npm('spec:check'),
  npm('test:coverage'),
  npm('mutation:credit'),
  npm('mutation:guard'),
  npm('mutation:course-map'),
  npm('build:site'),
  // The site just built (PAGES_OUTPUT_DIR or dist/site): no outside request, marker or internal name. The names
  // come from the private fingerprint file. This build has no films, so every tracked text file is checked for names too.
  { argv: script('check-published-site.ts', output || 'dist/site', '.') },
  gitleaks('dir', '--no-banner', '--redact', output || 'dist'),
  // Exactly the pushed commits: from the remote sha, without what <remote>/main already has; on a new branch, the commits
  // the destination server (git ls-remote, asked only then) does not have; on an empty server or without arguments,
  // the whole history.
  { argv: script('pre-push-commitlint.ts', remote, address), refs: true },
];

const run = (): number => {
  const [remote = '', address = ''] = process.argv.slice(2);
  // The checks build scratch repositories: they must not inherit the repository of the running hook.
  const env = { ...process.env };
  delete env.GIT_DIR;
  delete env.GIT_INDEX_FILE;
  delete env.GIT_WORK_TREE;
  // The hook input is read once. Git still runs pre-push for an up-to-date push and sends no ref lines:
  // nothing goes out, nothing to check. That the lines reach this job is proven in secret-scan-gate.test.ts.
  const refs = readFileSync(0, 'utf8').replace(/\n+$/u, '');
  if (!refs) {
    console.error('pre-push: nothing to push, checks skipped');
    return 0;
  }
  for (const step of gateSteps(remote, address, env.PAGES_OUTPUT_DIR)) {
    const [command, ...args] = step.argv;
    const result = spawnSync(command, args, {
      env,
      input: step.refs ? `${refs}\n` : '',
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    if (result.error) console.error(`pre-push: ${command}: ${result.error.message}`);
    if (result.status !== 0) return result.status ?? 1;
  }
  return 0;
};

if (import.meta.main) process.exitCode = run();
