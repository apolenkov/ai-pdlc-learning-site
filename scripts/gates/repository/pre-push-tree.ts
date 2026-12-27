// Git's index flags and cached stat data are not proof of the bytes read by a check.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
  readlinkSync,
  realpathSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;
const ZERO = /^0+$/u;
const BLOB = /^(100644|100755|120000) blob ([0-9a-f]{40}|[0-9a-f]{64})\t([\s\S]+)$/u;
const MAX_BUFFER = 16_777_216;
const OWNER_EXECUTABLE = 0o100;
const SHA1_LENGTH = 40;

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: MAX_BUFFER });
const paths = (cwd: string, ...args: string[]): string[] =>
  git(cwd, ...args)
    .split('\0')
    .filter(Boolean);

const headOf = (cwd: string): string => git(cwd, 'rev-parse', '--verify', 'HEAD^{commit}').trim();

const outgoingCommit = (cwd: string, line: string, head: string): boolean => {
  const [ref, local, remoteRef, remote, extra] = line.split(/[ \t]+/u);
  if (!ref || !local || !remoteRef || !remote || extra || !SHA.test(local) || !SHA.test(remote))
    throw new Error('invalid outgoing ref line');
  if (ZERO.test(local)) {
    if (ref !== '(delete)') throw new Error('invalid deletion ref');
    return false;
  }
  if (git(cwd, 'rev-parse', '--verify', `${local}^{commit}`).trim() !== head)
    throw new Error('outgoing commit is not HEAD; check out the commit you want to push');
  return true;
};

const matchingMode = (mode: string, bits: number): boolean =>
  process.platform === 'win32' || ((bits & OWNER_EXECUTABLE) !== 0) === (mode === '100755');

const readBlob = (file: string, mode: string): Buffer | undefined => {
  if (mode === '120000') return readlinkSync(file, { encoding: 'buffer' });
  // Check the same open file we hash. A replacement link must never redirect the read.
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const entry = fstatSync(fd);
    if (!entry.isFile() || !matchingMode(mode, entry.mode)) return undefined;
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
};

const matchesBlob = (root: string, entry: string): boolean => {
  const [, mode, expected, path] = BLOB.exec(entry) ?? [];
  if (!mode || !expected || !path) throw new Error('unsupported Git tree entry');
  const file = join(root, path);
  try {
    if (realpathSync(dirname(file)) !== dirname(file)) return false;
    const actual = readBlob(file, mode);
    return (
      actual !== undefined &&
      createHash(expected.length === SHA1_LENGTH ? 'sha1' : 'sha256')
        .update(`blob ${actual.length}\0`)
        .update(actual)
        .digest('hex') === expected
    );
  } catch {
    return false;
  }
};

/** No checkout or worktree copy: compare all tracked bytes to the outgoing immutable Git tree. */
export const verifyPushTree = (cwd: string, refs: string): void => {
  const head = headOf(cwd);
  if (
    !refs
      .split('\n')
      .filter(Boolean)
      .map((line) => outgoingCommit(cwd, line, head))
      .some(Boolean)
  )
    return;
  const hidden = paths(cwd, 'ls-files', '-v', '-z').filter((entry) => /^[a-zS] /u.test(entry));
  if (hidden.length > 0)
    throw new Error(
      'hidden index flags (assume-unchanged / skip-worktree); clear them and restore the files before pushing',
    );
  if (paths(cwd, 'diff', '--cached', '--name-only', '-z', head, '--').length > 0)
    throw new Error('index differs from outgoing commit; commit or stash the changes');
  if (paths(cwd, 'ls-files', '--others', '--exclude-standard', '-z').length > 0)
    throw new Error('untracked files exist; commit or move them out of the checkout');
  const root = realpathSync(git(cwd, 'rev-parse', '--show-toplevel').trim());
  if (paths(cwd, 'ls-tree', '-r', '-z', head).some((entry) => !matchesBlob(root, entry)))
    throw new Error('working files differ from outgoing commit; commit or stash the changes');
};
