// The test suite of the full check runs in parts, and one coverage floor covers all of them together.
// `run <n>` runs one part and keeps its raw V8 data (the format c8 reads) with a stamp of the commit;
// `merge` puts the data of every part into one folder for `c8 report`, or refuses and says why.
// node --test-shard deals the sorted list of test files out in turn, so a new file joins a part by itself.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

export const TEST_PARTS = 3;
/** Tests each part must run. A new file shifts the deal, so the floor sits below the smallest part (481 to 620). */
export const PART_MIN_EXECUTED = 450;

const DATA = resolve('coverage/parts');
const MERGED = join(DATA, 'merged');
const rawOf = (part: number): string => join(DATA, String(part), 'raw');
const stampOf = (part: number): string => join(DATA, String(part), 'commit');

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();

/** The commit in the working folder; uncommitted or untracked files make it a dirty tree. */
const treeState = (): string => {
  const dirty = git('status', '--porcelain', '--untracked-files=all') !== '';
  return `${git('rev-parse', 'HEAD')}${dirty ? ' with uncommitted changes' : ''}`;
};

const runPart = (part: number): number => {
  // The old stamp goes first: a part that fails or is stopped leaves no accepted data.
  rmSync(join(DATA, String(part)), { recursive: true, force: true });
  mkdirSync(rawOf(part), { recursive: true });
  const before = treeState();
  const { status } = spawnSync('npm', ['run', 'test:suite'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_V8_COVERAGE: rawOf(part),
      TEST_MIN_EXECUTED: String(PART_MIN_EXECUTED),
      TEST_SHARD: `${String(part)}/${String(TEST_PARTS)}`,
    },
  });
  if (status !== 0) return status ?? 1;
  const same = treeState() === before;
  writeFileSync(stampOf(part), same ? before : 'a tree that changed during the run');
  return 0;
};

/** Why the data of a part cannot be used, or nothing. */
const refusal = (part: number, head: string): string | undefined => {
  const again = `run npm run check:full:tests-${String(part)}`;
  if (!existsSync(stampOf(part)))
    return `no data of part tests-${String(part)}: it did not run or it failed; ${again}`;
  const stamp = readFileSync(stampOf(part), 'utf8');
  if (stamp === head) return undefined;
  return `the data of part tests-${String(part)} is from ${stamp}, not from commit ${head}; ${again}`;
};

const problemsOf = (parts: readonly number[]): string[] => {
  const state = treeState();
  if (state.includes(' '))
    return ['the tree has uncommitted changes; commit them and run the test parts again'];
  return parts.flatMap((part) => refusal(part, state) ?? []);
};

const copyRaw = (part: number): void => {
  for (const file of readdirSync(rawOf(part))) {
    const target = join(MERGED, `${String(part)}-${file}`);
    copyFileSync(join(rawOf(part), file), target, constants.COPYFILE_FICLONE);
  }
};

const merge = (): number => {
  rmSync(MERGED, { recursive: true, force: true });
  const parts = Array.from({ length: TEST_PARTS }, (_, index) => index + 1);
  const problems = problemsOf(parts);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`coverage: ${problem}`);
    return 1;
  }
  mkdirSync(MERGED, { recursive: true });
  for (const part of parts) copyRaw(part);
  return 0;
};

const main = (command: string | undefined, part: number): number => {
  if (command === 'merge') return merge();
  if (command === 'run' && Number.isInteger(part) && part >= 1 && part <= TEST_PARTS)
    return runPart(part);
  console.error(`coverage-parts: use «run <1-${String(TEST_PARTS)}>» or «merge»`);
  return 2;
};

if (import.meta.main) process.exitCode = main(process.argv[2], Number(process.argv[3]));
