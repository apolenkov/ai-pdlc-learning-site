// The own check of every kit under stages/, with the kit's own packages, as .github/workflows/stages.yml runs it.
// It works in a temporary clone of HEAD, so the installed packages never appear beside the course files that
// the other parts of the full check read.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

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

/** The reporter's own proof: a command that started no test run leaves no receipt. */
const testsRan = (receipt: string, minTests: number): boolean => {
  if (existsSync(receipt) && Number(readFileSync(receipt, 'utf8')) >= minTests) return true;
  console.error(`check-stages: no proof that at least ${String(minTests)} tests ran`);
  return false;
};

const checkStage = (work: string, { stage, packageDir, script, minTests }: StageCheck): boolean => {
  const cwd = join(work, 'course/stages', stage, packageDir);
  const receipt = join(work, `${stage}.receipt`);
  const env = cleanEnv();
  const npm = (args: string[], extra: NodeJS.ProcessEnv = {}): boolean =>
    spawnSync('npm', args, { cwd, env: { ...env, ...extra }, stdio: 'inherit' }).status === 0;
  const start = performance.now();
  const passed =
    npm(['ci', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund']) &&
    npm(['run', script], {
      NODE_OPTIONS: `--test-reporter=spec --test-reporter-destination=stdout --test-reporter=${REPORTER} --test-reporter-destination=stderr`,
      TEST_MIN_EXECUTED: String(minTests),
      TEST_RUN_RECEIPT: receipt,
    }) &&
    testsRan(receipt, minTests);
  const seconds = Math.round((performance.now() - start) / MS_IN_SECOND);
  console.error(
    `[stages] ${stage}: ${script} ${passed ? 'passed' : 'failed'}, ${String(seconds)}s`,
  );
  return passed;
};

const main = (): number => {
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
    // Every kit runs, so one run names all the failures.
    return STAGE_CHECKS.map((check) => checkStage(work, check)).every(Boolean) ? 0 : 1;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

if (import.meta.main) process.exitCode = main();
