// The key check of the files Git keeps: every file of HEAD, read from its Git object, in a temporary folder.
// The pre-push gate has already proved that HEAD is the outgoing commit. Files Git ignores are not sent,
// so downloaded films and installed packages are not read.
// gitleaks passes over some files by name or kind (pictures, fonts, lock files). So it reads each file twice:
// under its own path, for the rules about paths, and as plain text under a neutral name.
import { type ExecException, execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { constants, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const OUTPUT_LIMIT = 67_108_864; // 64 MiB per output stream.
const BLOB = /^\d{6} blob ([0-9a-f]+)\t([\s\S]+)$/u;
const NO_LEAKS = /^\S+ INF no leaks found$/mu;
const SIGNALS = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;
const SIGNAL_EXIT = 128; // The shell convention: 128 and the number of the signal.
const LINE_FEED = 10;
const INSTALL =
  'gate: install gitleaks: brew install gitleaks, or https://github.com/gitleaks/gitleaks#installing';

/** Only the scanner's own summary line proves a finished scan; a warning means an incomplete one. */
const isClean = (stdout: string, stderr: string): boolean => {
  const summary = NO_LEAKS.test(stripVTControlCharacters(stderr));
  if (!summary) console.error('gate: gitleaks: no summary line of a clean scan');
  return summary && !/(?:^|\s)(?:WRN|ERR|FTL)\s/u.test(stripVTControlCharacters(stdout + stderr));
};

const explain = (error: ExecException): void => {
  console.error('gate: gitleaks:', error.message);
  if (error.code === 'ENOENT') console.error(INSTALL);
};

/** Runs gitleaks and shows its output: 0 only for a finished scan without findings. */
export const runGitleaks = (
  args: readonly string[],
  options: { cwd?: string; env: NodeJS.ProcessEnv; signal?: AbortSignal },
): Promise<number> =>
  new Promise((resolve) => {
    const { signal, ...rest } = options;
    const limits = { ...rest, maxBuffer: OUTPUT_LIMIT };
    const child = execFile('gitleaks', args, limits, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') {
        explain(error);
        resolve(1);
        return;
      }
      process.stdout.write(stdout);
      process.stderr.write(stderr);
      resolve(!error && isClean(stdout, stderr) ? 0 : 1);
    });
    // Not the signal option of execFile: it sends SIGTERM, which a program may ignore, and does not wait for the end.
    signal?.addEventListener('abort', () => child.kill('SIGKILL'));
  });

/**
 * A file with zero bytes becomes the readable text inside it, one run per line; other files stay as they are.
 * The first line hides the signature of a binary format, by which gitleaks would pass the file over.
 */
const readableText = (content: Buffer): Buffer => {
  const text = content.includes(0)
    ? Buffer.from(content.toString('latin1').replaceAll(/[^\t\n -~]+/gu, '\n'), 'latin1')
    : content;
  return Buffer.concat([Buffer.from('text\n'), text]);
};

/** The entries of `git ls-tree -z`. A submodule is a link to a commit: its files are not here to read. */
const treeFiles = (listing: string): { id: string; path: string }[] =>
  listing
    .split('\0')
    .filter(Boolean)
    .map((entry) => {
      const [, id, path] = BLOB.exec(entry) ?? [];
      if (!id || !path) throw new Error(`unsupported Git tree entry: ${entry}`);
      return { id, path };
    });

/**
 * Writes every file of HEAD, byte for byte: no attributes, filters or replaced objects.
 * `files` holds them under their own paths, `text` as numbered text files in the order of the tree.
 */
const exportHead = (cwd: string, target: string): void => {
  const git = (args: string[], input = ''): Buffer =>
    execFileSync('git', ['--no-replace-objects', ...args], { cwd, input, maxBuffer: Infinity });
  const files = treeFiles(git(['ls-tree', '-r', '-z', '--full-tree', 'HEAD']).toString('utf8'));
  if (files.length === 0) throw new Error('HEAD has no files');
  const objects = git(['cat-file', '--batch'], files.map(({ id }) => `${id}\n`).join(''));
  mkdirSync(join(target, 'text'));
  let offset = 0;
  for (const [index, { id, path }] of files.entries()) {
    const start = objects.indexOf(LINE_FEED, offset) + 1;
    const [found, type, size] = objects.toString('utf8', offset, start).trimEnd().split(' ');
    if (found !== id || type !== 'blob') throw new Error(`cannot read object ${id}`);
    const end = start + Number(size);
    const content = objects.subarray(start, end);
    const file = join(target, 'files', path);
    mkdirSync(dirname(file), { recursive: true });
    // Two names that are one file on this disk must stop the check, not hide one another.
    writeFileSync(file, content, { flag: 'wx' });
    writeFileSync(join(target, 'text', `${String(index)}.txt`), readableText(content));
    offset = end + 1;
  }
};

const scanHead = async (cwd: string, signal: AbortSignal): Promise<number> => {
  const target = mkdtempSync(join(tmpdir(), 'key-scan-'));
  try {
    exportHead(cwd, target);
    const codes = await Promise.all(
      ['files', 'text'].map((folder) =>
        runGitleaks(['dir', '--no-banner', '--redact', '.'], {
          cwd: join(target, folder),
          env: process.env,
          signal,
        }),
      ),
    );
    return codes.every((code) => code === 0) ? 0 : 1;
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
};

/** A listener keeps the process alive on a signal: the scanners stop, the folder is removed, the check fails. */
const main = async (): Promise<number> => {
  const stop = new AbortController();
  let interrupted = 0;
  for (const name of SIGNALS) {
    process.on(name, () => {
      interrupted = SIGNAL_EXIT + constants.signals[name];
      stop.abort();
    });
  }
  const code = await scanHead(process.cwd(), stop.signal);
  return interrupted || code;
};

if (import.meta.main) process.exitCode = await main();
