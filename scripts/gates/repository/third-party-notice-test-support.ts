import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../../..');
export const NOTICE_FILE = 'THIRD_PARTY_NOTICES.md';

const GSAP_FILE = /(?:^|\/)gsap(?:\.min)?\.js$/;
const HEADER_LENGTH = 600;

export interface GsapCopy {
  path: string;
  header: string;
}

/** Git index entries of GSAP files: every tracked path counts, with the start of each file where the license header sits. */
export function trackedGsapCopies(): GsapCopy[] {
  const listing = execFileSync('git', ['ls-files', '-z'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return copiesFromListing(
    listing,
    (path) => existsSync(resolve(ROOT, path)),
    (path) => readFileSync(resolve(ROOT, path), 'utf8'),
  );
}

/**
 * Turns a `git ls-files -z` listing into copy entries. Every tracked path is kept: an index entry
 * without a file on disk is an uncommitted removal, and it keeps an empty header, so the notice
 * check reports it instead of ignoring a file the repository still tracks.
 */
export function copiesFromListing(
  listing: string,
  exists: (path: string) => boolean,
  read: (path: string) => string,
): GsapCopy[] {
  return listing
    .split('\0')
    .filter((path) => GSAP_FILE.test(path))
    .map((path) => ({
      path,
      header: exists(path) ? read(path).slice(0, HEADER_LENGTH) : '',
    }));
}

/**
 * GSAP section of the third-party licenses file: from the "## GSAP <version>" heading to the next
 * level-two heading.
 */
export function gsapSection(notice: string): { version: string; text: string } | undefined {
  const start = /^## GSAP (\d+\.\d+\.\d+)$/m.exec(notice);
  if (start === null) return undefined;
  const rest = notice.slice(start.index + start[0].length);
  const next = /^## /m.exec(rest);
  return { version: start[1] ?? '', text: next === null ? rest : rest.slice(0, next.index) };
}

/** Paths from list entries like "- `path/gsap.min.js`". */
function listedPaths(sectionText: string): string[] {
  return [...sectionText.matchAll(/^- `([^`]+)`$/gm)].map((m) => m[1] ?? '');
}

/**
 * Discrepancies between the third-party licenses file and GSAP files in the tree; an empty list
 * means everything matches.
 */
export function noticeProblems(notice: string, copies: readonly GsapCopy[]): string[] {
  const section = gsapSection(notice);
  if (section === undefined) return [`в ${NOTICE_FILE} нет раздела "## GSAP <версия>"`];
  const problems: string[] = [];
  const listed = listedPaths(section.text);
  const tracked = new Set(copies.map((copy) => copy.path));
  for (const path of tracked) {
    if (!listed.includes(path)) problems.push(`путь не назван в списке: ${path}`);
  }
  for (const path of listed) {
    if (!tracked.has(path)) problems.push(`в списке путь, которого нет в дереве: ${path}`);
  }
  for (const copy of copies) {
    if (!/@license[^\n]*GreenSock/.test(copy.header)) {
      problems.push(`нет заголовка с лицензией GreenSock: ${copy.path}`);
    } else if (!copy.header.includes(`GSAP ${section.version}`)) {
      problems.push(`версия в заголовке не ${section.version}: ${copy.path}`);
    }
  }
  return problems;
}
