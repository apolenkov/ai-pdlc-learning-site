#!/usr/bin/env node
// Under video/ Git must not hold two files with identical content: a shared file is stored once,
// the other places get a copy from preparation (film-files.json, film-copies*.json) or a link.
// node video/_shared/dedupe.ts prints a summary
// node video/_shared/dedupe.ts --check code 1 if a duplicate came back
// node video/_shared/dedupe.ts --json summary and groups
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const SYMLINK = '120000';

/** Groups of tracked files with identical content (links don't count); empty means no duplicates. */
export const duplicateGroups = (cwd = root) => {
  const listing = execFileSync('git', ['ls-files', '-s', '-z', '--', 'video'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const byHash = new Map<string, string[]>();
  for (const entry of listing.split('\0')) {
    if (!entry) continue;
    const [meta, path] = entry.split('\t');
    const [mode, hash] = meta!.split(' ');
    if (mode === SYMLINK) continue;
    const list = byHash.get(hash!) ?? [];
    list.push(path!);
    byHash.set(hash!, list);
  }
  return [...byHash.values()]
    .filter((paths) => paths.length > 1)
    .sort((a, b) => b.length - a.length);
};

/** Registry numbers: groups, copies, extra copies and bytes of extra copies. */
export const duplicateReport = (cwd = root) => {
  const groups = duplicateGroups(cwd);
  let copies = 0;
  let extra = 0;
  let bytes = 0;
  for (const paths of groups) {
    const size = statSync(resolve(cwd, paths[0]!)).size;
    copies += paths.length;
    extra += paths.length - 1;
    bytes += (paths.length - 1) * size;
  }
  return { groups: groups.length, copies, extra, bytes, paths: groups };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const report = duplicateReport();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.groups === 0) {
    console.log('дублей нет');
  } else {
    for (const paths of report.paths) console.error(paths.join(' = '));
    console.error(
      `дублей: ${report.groups} групп, ${report.extra} лишних копий, ${report.bytes} Б`,
    );
  }
  process.exit(process.argv.includes('--check') && report.groups > 0 ? 1 : 0);
}
