// The pre-push gate. A script job: Lefthook skips a run job when the pushed commits change no file
// (an empty commit), and its message would go out unchecked; a script job runs on every push.
// Lefthook passes the remote name and address as arguments and, with use_stdin, the ref lines Git sends.
import { execFile, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { verifyPushTree } from '../../scripts/gates/repository/pre-push-tree.ts';

export interface Step {
  argv: [string, ...string[]];
  /** The step reads the ref lines of the push on stdin. */
  refs?: true;
}

/** A named group of full-check steps: `npm run check:full:<name>` runs one part on its own. */
export interface Part {
  name: string;
  steps: Step[];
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

// The full check targets ten minutes per part, without enforcing a timeout. Parts run two at a time:
// a part runs its own steps in order, and no two parts write the same build directory,
// temporary directory or port — the tests keep scratch in mkdtemp folders and listen on port 0,
// only the site part writes dist/, and only the tests part instruments coverage.
// check-full.ts runs the parts; a part of its own is an npm script named by the part.
export const fullParts = (output: string | undefined): Part[] => [
  {
    name: 'tests',
    steps: [npm('standards:verify'), npm('test:coverage')],
  },
  {
    name: 'stages',
    steps: [
      // The kits run after a root install. The requirements tests use the root tsx dependency
      // to resolve their TypeScript sources through the kit's .js import paths.
      npm('test:stages'),
    ],
  },
  {
    name: 'site',
    steps: [
      npm('build:site'),
      // The site just built (PAGES_OUTPUT_DIR or dist/site): no outside request, marker or internal name. The names
      // come from the private fingerprint file. This build has no films, so every tracked text file is checked for names too.
      { argv: script('gates/published/check-published-site.ts', output || 'dist/site', '.') },
      gitleaks('dir', '--no-banner', '--redact', output || 'dist'),
    ],
  },
];

/** Every full-check step, in part order: the parts partition this list. */
export const fullSteps = (output: string | undefined): Step[] =>
  fullParts(output).flatMap((part) => part.steps);

// The three Stryker runs each take minutes: npm run check:mutation runs them apart from the full check,
// on a batch whose tests and site the maintainer wants without waiting for mutations.
// A pull request whose change touches a file in the mutate list of any stryker*.json, its tests
// or the stryker*.json itself requires npm run check:mutation before it is sent.
export const mutationSteps: Step[] = [
  npm('mutation:credit'),
  npm('mutation:guard'),
  npm('mutation:course-map'),
];

/** Runs tasks with at most `limit` of them at once and reports every exit status in task order. */
const runPool = async (
  tasks: readonly (() => Promise<number>)[],
  limit: number,
): Promise<number[]> => {
  const results = new Array<number>(tasks.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= tasks.length) return;
      const task = tasks[index];
      if (!task) return;
      results[index] = await task();
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, tasks.length)) }, worker));
  return results;
};

/** Full-check parts, two at a time; a failing part does not stop the others, the first failure wins. */
export const runParts = async (
  parts: readonly Part[],
  env: NodeJS.ProcessEnv,
  limit = 2,
): Promise<number> => {
  const codes = await runPool(
    parts.map((part) => async () => runSteps(part.steps, env)),
    limit,
  );
  return codes.find((code) => code !== 0) ?? 0;
};

const treeMatches = (refs: string): boolean => {
  try {
    verifyPushTree(process.cwd(), refs);
    return true;
  } catch (error) {
    console.error(`pre-push: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
};

const cleanGitEnv = (): NodeJS.ProcessEnv => {
  const env = { ...process.env };
  delete env.GIT_DIR;
  delete env.GIT_INDEX_FILE;
  delete env.GIT_WORK_TREE;
  return env;
};

const run = async (): Promise<number> => {
  const [remote = '', address = ''] = process.argv.slice(2);
  const env = cleanGitEnv();
  const refs = readFileSync(0, 'utf8').replace(/\n+$/u, '');
  if (!refs) {
    console.error('pre-push: nothing to push, checks skipped');
    return 0;
  }
  if (!treeMatches(refs)) return 1;
  const [guard, ...checks] = gateSteps(remote, address);
  if (!guard) throw new Error('Missing corp-guard');
  const status = await runSteps([guard], env, refs);
  if (status !== 0) return status;
  const results = await runPool(
    checks.map((step) => async () => runSteps([step], env, refs)),
    2,
  );
  const failure = results.find((code) => code !== 0);
  return failure ?? (treeMatches(refs) ? 0 : 1);
};

const historyOutputLimit = 67_108_864; // 64 MiB per output stream.

// Git warnings can leave the history reader with no patches and a successful exit code.
const scanHistory = (args: string[], env: NodeJS.ProcessEnv): Promise<number> =>
  new Promise((resolve) => {
    const parameters = `${env.GIT_CONFIG_PARAMETERS ?? ''} 'color.diff=false'`.trimStart();
    execFile(
      'gitleaks',
      args,
      { maxBuffer: historyOutputLimit, env: { ...env, GIT_CONFIG_PARAMETERS: parameters } },
      (error, stdout, stderr) => {
        if (error && typeof error.code !== 'number') {
          console.error('gate: gitleaks:', error.message);
          resolve(1);
          return;
        }
        process.stdout.write(stdout);
        process.stderr.write(stderr);
        const incomplete =
          stdout.includes('stderr is not empty') || stderr.includes('stderr is not empty');
        resolve(error || incomplete ? 1 : 0);
      },
    );
  });

const runStep = (step: Step, env: NodeJS.ProcessEnv, refs: string): Promise<number> => {
  const [command, ...args] = step.argv;
  if (command === 'gitleaks' && args[0] === 'git') return scanHistory(args, env);
  const child = spawn(command, args, {
    env,
    stdio: [step.refs ? 'pipe' : 'ignore', 'inherit', 'inherit'],
  });
  return new Promise<number>((resolve) => {
    child.on('error', (error) => {
      console.error(`gate: ${command}: ${error.message}`);
      resolve(1);
    });
    child.on('close', (code) => resolve(code ?? 1));
    child.stdin?.on('error', () => resolve(1));
    child.stdin?.end(`${refs}\n`);
  });
};

export const runSteps = async (
  steps: Step[],
  env: NodeJS.ProcessEnv,
  refs = '',
): Promise<number> => {
  for (const step of steps) {
    const start = performance.now();
    const [command, ...args] = step.argv;
    const status = await runStep(step, env, refs);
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
