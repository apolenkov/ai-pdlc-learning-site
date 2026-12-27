// The key check of the files Git keeps: every file of HEAD, read from its Git object, in a temporary folder.
// The pre-push gate has already proved that HEAD is the outgoing commit. Files Git ignores are not sent,
// so downloaded films and installed packages are not read.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const OUTPUT_LIMIT = 67_108_864; // 64 MiB per output stream.
const BLOB = /^\d{6} blob ([0-9a-f]+)\t([\s\S]+)$/u;
const LINE_FEED = 10;
const INSTALL =
  'gate: install gitleaks: brew install gitleaks, or https://github.com/gitleaks/gitleaks#installing';

/** Runs gitleaks and shows its output. A warning means an incomplete scan, so it fails like a finding. */
export const runGitleaks = (
  args: readonly string[],
  options: { cwd?: string; env: NodeJS.ProcessEnv },
): Promise<number> =>
  new Promise((resolve) => {
    execFile('gitleaks', args, { ...options, maxBuffer: OUTPUT_LIMIT }, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') {
        console.error('gate: gitleaks:', error.message);
        if (error.code === 'ENOENT') console.error(INSTALL);
        resolve(1);
        return;
      }
      process.stdout.write(stdout);
      process.stderr.write(stderr);
      const warned = /(?:^|\s)(?:WRN|ERR|FTL)\s/u.test(stripVTControlCharacters(stdout + stderr));
      resolve(error || warned ? 1 : 0);
    });
  });

/** Writes every file of HEAD under `target`, byte for byte: no attributes, filters or replaced objects. */
const exportHead = (cwd: string, target: string): void => {
  const git = (args: string[], input = ''): Buffer =>
    execFileSync('git', ['--no-replace-objects', ...args], { cwd, input, maxBuffer: Infinity });
  const files = git(['ls-tree', '-r', '-z', '--full-tree', 'HEAD'])
    .toString('utf8')
    .split('\0')
    .flatMap((entry) => {
      const [, id, path] = BLOB.exec(entry) ?? [];
      return id && path ? [{ id, path }] : [];
    });
  if (files.length === 0) throw new Error('HEAD has no files');
  const objects = git(['cat-file', '--batch'], files.map(({ id }) => `${id}\n`).join(''));
  let offset = 0;
  for (const { id, path } of files) {
    const start = objects.indexOf(LINE_FEED, offset) + 1;
    const [found, type, size] = objects.toString('utf8', offset, start).trimEnd().split(' ');
    if (found !== id || type !== 'blob') throw new Error(`cannot read object ${id}`);
    const end = start + Number(size);
    const file = join(target, path);
    mkdirSync(dirname(file), { recursive: true });
    // Two names that are one file on this disk must stop the check, not hide one another.
    writeFileSync(file, objects.subarray(start, end), { flag: 'wx' });
    offset = end + 1;
  }
};

const scanHead = async (cwd: string): Promise<number> => {
  const target = mkdtempSync(join(tmpdir(), 'key-scan-'));
  try {
    exportHead(cwd, target);
    return await runGitleaks(['dir', '--no-banner', '--redact', '.'], {
      cwd: target,
      env: process.env,
    });
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
};

if (import.meta.main) process.exitCode = await scanHead(process.cwd());
