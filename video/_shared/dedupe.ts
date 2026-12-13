#!/usr/bin/env node
// В Git под video/ не должно быть двух файлов с одинаковым содержимым: общий файл лежит один раз,
// остальные места получают копию подготовкой (film-files.json, film-copies*.json) или ссылку.
//   node video/_shared/dedupe.ts           печатает сводку
//   node video/_shared/dedupe.ts --check   код 1, если дубль вернулся
//   node video/_shared/dedupe.ts --json    сводка и группы
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const SYMLINK = '120000';

/** Группы отслеживаемых файлов с одинаковым содержимым (ссылки не в счёт); пусто — дублей нет. */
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

/** Числа для реестра: группы, копии, лишние копии и байты лишних копий. */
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
