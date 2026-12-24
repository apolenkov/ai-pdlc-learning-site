// The pre-push gate. A script job: Lefthook skips a run job when the pushed commits change no file
// (an empty commit), and its message would go out unchecked; a script job runs on every push.
// Lefthook passes the remote name and address as arguments and, with use_stdin, the ref lines Git sends.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

export interface Step {
  argv: [string, ...string[]];
  /** The step reads the ref lines of the push on stdin. */
  refs?: true;
}

const script = (name: string, ...args: string[]): Step['argv'] => [
  'node',
  `scripts/${name}`,
  ...args,
];
const npm = (name: string): Step => ({ argv: ['npm', 'run', name] });
const gitleaks = (...args: string[]): Step => ({ argv: ['gitleaks', ...args] });

/** Corp-guard runs first. All remaining checks must pass before Git can send refs. */
export const gateSteps = (remote: string, address: string): Step[] => [
  // Corp-guard checks every outgoing commit before the other checks.
  { argv: script('gates/corp-guard/corp-guard.ts', 'pre-push', remote, address), refs: true },
  gitleaks('git', '--no-banner', '--redact'),
  gitleaks('dir', '--no-banner', '--redact', '.'),
  npm('audit:high'),
  npm('spec:check'),
  { argv: script('gates/published/check-published-site.ts', '--sources-only', '.') },
  npm('test:fast'),
  // Exactly the pushed commits: from the remote sha, without what <remote>/main already has; on a new branch, the commits
  // the destination server (git ls-remote, asked only then) does not have; on an empty server or without arguments,
  // the whole history.
  { argv: script('gates/repository/pre-push-commitlint.ts', remote, address), refs: true },
];

export const fullSteps = (output: string | undefined): Step[] => [
  npm('standards:verify'),
  npm('test:coverage'),
  // The stage kit unit tests that run on plain Node; a kit file that needs a package of its own waits
  // until the kit has its npm ci, and is then added to test:stages.
  npm('test:stages'),
  npm('build:site'),
  // The site just built (PAGES_OUTPUT_DIR or dist/site): no outside request, marker or internal name. The names
  // come from the private fingerprint file. This build has no films, so every tracked text file is checked for names too.
  { argv: script('gates/published/check-published-site.ts', output || 'dist/site', '.') },
  gitleaks('dir', '--no-banner', '--redact', output || 'dist'),
];

// The three Stryker runs each take minutes: npm run check:mutation runs them apart from the full check,
// on a batch whose tests and site the maintainer wants without waiting for mutations.
// A pull request whose change touches a file in the mutate list of any stryker*.json, its tests
// or the stryker*.json itself requires npm run check:mutation before it is sent.
export const mutationSteps: Step[] = [
  npm('mutation:credit'),
  npm('mutation:guard'),
  npm('mutation:course-map'),
];

const run = async (): Promise<number> => {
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
  const [guard, ...checks] = gateSteps(remote, address);
  if (!guard) throw new Error('Missing corp-guard');
  const status = await runSteps([guard], env, refs);
  if (status !== 0) return status;

  const results = await Promise.all(checks.map((step) => runSteps([step], env, refs)));
  return results.find((code) => code !== 0) ?? 0;
};

export const runSteps = async (
  steps: Step[],
  env: NodeJS.ProcessEnv,
  refs = '',
): Promise<number> => {
  for (const step of steps) {
    const start = performance.now();
    const [command, ...args] = step.argv;
    const child = spawn(command, args, {
      env,
      stdio: [step.refs ? 'pipe' : 'ignore', 'inherit', 'inherit'],
    });
    const status = await new Promise<number>((resolve) => {
      child.on('error', (error) => {
        console.error(`gate: ${command}: ${error.message}`);
        resolve(1);
      });
      child.on('close', (code) => resolve(code ?? 1));
      child.stdin?.on('error', () => resolve(1));
      child.stdin?.end(`${refs}\n`);
    });
    // Never log remote arguments.
    const label = command === 'node' ? args[0] : step.argv.join(' ');
    console.error(
      `[gate] ${label} ${((performance.now() - start) / 1000).toFixed(2)}s exit=${status}`,
    );
    if (status !== 0) return status;
  }
  return 0;
};

if (import.meta.main) process.exitCode = await run();
