// The own check of every kit under stages/, with the kit's own packages, as .github/workflows/stages.yml runs it.
// It works in a temporary clone of HEAD, so the installed packages never appear beside the course files that
// the other parts of the full check read.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { stopOnSignal } from './stop-on-signal.ts';

export interface StageCheck {
  stage: string;
  /** The folder of package.json inside the kit. */
  packageDir: string;
  /** stage-4-code: `check` also needs a Store registered on the machine. git-markdown-intent: it needs an example branch. */
  script: 'check' | 'check:code' | 'test';
  minTests: number;
}

export const STAGE_CHECKS: readonly StageCheck[] = [
  { stage: 'stage-1', packageDir: '.github/scripts', script: 'check', minTests: 23 },
  { stage: 'stage-2', packageDir: 'scripts', script: 'check', minTests: 30 },
  { stage: 'stage-3', packageDir: '.', script: 'check', minTests: 52 },
  { stage: 'stage-4-code', packageDir: '.', script: 'check:code', minTests: 48 },
  { stage: 'stage-4-requirements', packageDir: '.', script: 'check', minTests: 93 },
  { stage: 'git-markdown-intent', packageDir: 'scripts', script: 'test', minTests: 23 },
];

const MS_IN_SECOND = 1000;
const ROOT = process.cwd();
const REPORTER = pathToFileURL(join(import.meta.dirname, 'test-run-reporter.ts')).href;

const cleanEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

interface NpmOptions {
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
}

const endGroup = (leader: number): void => {
  try {
    process.kill(-leader, 'SIGKILL');
  } catch {
    // The group has just ended by itself.
  }
};

/** npm in a process group of its own, so that an interrupted check ends npm and everything npm started. */
const npm = (args: string[], { cwd, env, signal }: NpmOptions): Promise<boolean> =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const stdio = ['ignore', 'inherit', 'inherit'] as const;
    const child = spawn('npm', args, { cwd, env, stdio: [...stdio], detached: true });
    const stop = (): void => {
      if (child.pid) endGroup(child.pid);
    };
    signal.addEventListener('abort', stop);
    child.on('error', (error) => {
      console.error(`check-stages: npm: ${error.message}`);
    });
    child.on('close', (code) => {
      signal.removeEventListener('abort', stop);
      resolve(code === 0);
    });
  });

/** The reporter's own proof: a command that started no test run leaves no receipt. */
const testsRan = (receipt: string, minTests: number): boolean => {
  if (existsSync(receipt) && Number(readFileSync(receipt, 'utf8')) >= minTests) return true;
  console.error(`check-stages: no proof that at least ${String(minTests)} tests ran`);
  return false;
};

const checkStage = async (
  work: string,
  { stage, packageDir, script, minTests }: StageCheck,
  signal: AbortSignal,
): Promise<boolean> => {
  const cwd = join(work, 'course/stages', stage, packageDir);
  const receipt = join(work, `${stage}.receipt`);
  const env = cleanEnv();
  const install = ['ci', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund'];
  const testEnv = {
    ...env,
    NODE_OPTIONS: `--test-reporter=spec --test-reporter-destination=stdout --test-reporter=${REPORTER} --test-reporter-destination=stderr`,
    TEST_MIN_EXECUTED: String(minTests),
    TEST_RUN_RECEIPT: receipt,
  };
  const start = performance.now();
  const passed =
    (await npm(install, { cwd, env, signal })) &&
    (await npm(['run', script], { cwd, env: testEnv, signal })) &&
    testsRan(receipt, minTests);
  const seconds = Math.round((performance.now() - start) / MS_IN_SECOND);
  console.error(
    `[stages] ${stage}: ${script} ${passed ? 'passed' : 'failed'}, ${String(seconds)}s`,
  );
  return passed;
};

/** Every kit runs, so one run names all the failures; a signal ends the list. */
const checkAll = async (work: string, signal: AbortSignal): Promise<number> => {
  let code = 0;
  for (const check of STAGE_CHECKS) {
    if (signal.aborted) return 1;
    if (!(await checkStage(work, check, signal))) code = 1;
  }
  return code;
};

const main = async (signal: AbortSignal): Promise<number> => {
  const env = cleanEnv();
  const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd: ROOT, env, encoding: 'utf8' }).trim();
  if (git('status', '--porcelain', '--', 'stages') !== '') {
    console.error('check-stages: stages/ has uncommitted changes; this check reads the commit');
    return 1;
  }
  const work = mkdtempSync(join(tmpdir(), 'check-stages-'));
  const clone = join(work, 'course');
  try {
    git('clone', '--quiet', '--shared', '--no-checkout', ROOT, clone);
    git('-C', clone, 'checkout', '--quiet', '--detach', git('rev-parse', 'HEAD'));
    return await checkAll(work, signal);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

if (import.meta.main) process.exitCode = await stopOnSignal(main);
