// Tracked-file and line checks adapted from code-scanner's tools/docs/lang-check.ts.
// See CONTRIBUTING.md for the language policy.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import ts from 'typescript';

const localized = /[\p{Script=Cyrillic}\p{Script=Hebrew}]/u;
const code = /\.[cm]?[jt]sx?$/u;
const prose = /^(?:[^/]+\.md$|docs\/|skills\/|\.github\/)/u;

function included(path: string): boolean {
  // Practice repositories and the pinned standard are course examples with their own checks.
  if (/^(?:stages|standards)\//u.test(path)) return false;
  // Published film sources must match the pinned bytes in video/_shared/KIT.md.
  if (path.startsWith('video/_shared/kit/parts/')) return false;
  if (code.test(path) || /\.(?:css|sh)$/u.test(path)) return true;
  // Lesson pages have their own source check. Localized copies carry the translations.
  if (path.startsWith('docs/pages/') || /\.(?:ru|he)\.md$/u.test(path)) return false;
  return prose.test(path) && !/\.(?:gif|png|webp|jpe?g|mp4|woff2?)$/iu.test(path);
}

function lines(text: string, first: number, found: Set<number>): void {
  for (const [index, line] of text.split('\n').entries()) {
    if (localized.test(line)) found.add(first + index);
  }
}

// Dictionary keys store translated words, whether quoted or bare.
function foreignName(node: ts.Node): boolean {
  if (!ts.isIdentifier(node) && !ts.isPrivateIdentifier(node)) return false;
  if (!localized.test(node.text)) return false;
  if (!ts.isPropertyAssignment(node.parent) || node.parent.name !== node) return true;
  return !dictionary(node.parent.parent);
}

function dictionary(object: ts.ObjectLiteralExpression): boolean {
  if (/\.test\.[jt]sx?$/u.test(object.getSourceFile().fileName)) return true;
  const declaration = object.parent;
  if (!ts.isVariableDeclaration(declaration)) return false;
  return /\bRecord<\s*string,/u.test(declaration.type?.getText() ?? '');
}

// Literal values carry translated UI, film tracks and test fixtures. Inspect the syntax around them.
function checkCode(path: string, text: string, found: Set<number>): void {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const lineAt = (position: number) => source.getLineAndCharacterOfPosition(position).line + 1;
  function visit(node: ts.Node): void {
    if (foreignName(node)) found.add(lineAt(node.getStart(source)));
    if (node.kind > ts.SyntaxKind.LastToken) {
      for (const child of node.getChildren(source)) visit(child);
      return;
    }
    for (const range of [
      ...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.pos) ?? []),
    ]) {
      lines(text.slice(range.pos, range.end), lineAt(range.pos), found);
    }
  }
  visit(source);
}

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 67_108_864 });
const staged = process.argv.includes('--staged');
const tracked = staged
  ? git('diff', '--cached', '--name-only', '--diff-filter=ACMRT', '-z')
  : git('ls-files', '-z');

function check(path: string): void {
  const text = staged ? git('show', `:${path}`) : readFileSync(path, 'utf8');
  if (!localized.test(text)) return;
  const found = new Set<number>();
  inspect(path, text, found);
  for (const line of found) {
    console.error(`${path}:${String(line)}: use English (see CONTRIBUTING.md)`);
    process.exitCode = 1;
  }
}

function inspect(path: string, text: string, found: Set<number>): void {
  if (code.test(path)) checkCode(path, text, found);
  else if (path.endsWith('.css')) {
    // CSS content and custom properties supply localized captions on lesson pages.
    const captions = /(?:--caption-[a-z-]+|content):[ \t]*(?:"[^"\n]*"|'[^'\n]*')/gu;
    lines(text.replace(captions, ''), 1, found);
  } else lines(text, 1, found);
}

for (const path of tracked.split('\0').filter(included)) check(path);
