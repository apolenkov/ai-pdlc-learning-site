// Tracked-file and line checks adapted from code-scanner's tools/docs/lang-check.ts.
// See CONTRIBUTING.md for the language policy.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

import ts from 'typescript';

const localized = /[\p{Script=Cyrillic}\p{Script=Hebrew}]/u;
const code = /\.[cm]?[jt]sx?$/u;
// Requirements written in Russian before the language switched. A new specification must pass.
const legacySpecs = new Set([
  'architecture-review',
  'bilingual-course',
  'course-assets',
  'course-caption-delivery',
  'course-film-audio-delivery',
  'course-film-language-pilot',
  'course-film-render',
  'course-film-sources',
  'course-header',
  'course-home',
  'course-landing',
  'course-layout',
  'course-openspec',
  'course-practice-guidance',
  'course-tooling',
  'hebrew-course',
  'intent-stage-course',
  'intent-structure',
  'landing-route-film',
  'learner-tool-route',
  'machine-readable-course-framing',
  'not-found-page',
  'page-access',
  'page-parts',
  'pages-output-safety',
  'published-text-check',
  'reader-progress',
  'reader-progress-ui',
  'reference-pages',
  'source-quality',
  'third-party-notices',
  'video-sources',
  'voice-synthesis',
]);
// Changes started in Russian. An archived change was checked while it was active, so its history stays as written.
const legacyChanges =
  /^openspec\/changes\/(?:archive|en-picture-course-films|publish-en-he-video-captions|upgrade-course-openspec-230)\//u;

function legacy(path: string): boolean {
  const [, spec = ''] = /^openspec\/specs\/([^/]+)\/spec\.md$/u.exec(path) ?? [];
  return legacyChanges.test(path) || legacySpecs.has(spec);
}

function videoProse(path: string): boolean {
  // Storyboards, scene briefs and narration contain the actual Russian film copy.
  if (path === 'video/route-copy.md') return false;
  if (/\/(?:storyboard|vo-input)(?:\.en)?\.md$/u.test(path)) return false;
  return !/\/briefs\/(?:scene-[^/]+|scenes|voice)\.md$/u.test(path);
}

function included(path: string): boolean {
  // Practice repositories and the pinned standard are course examples with their own checks.
  if (/^(?:stages|standards)\//u.test(path)) return false;
  // Frozen HTML scenes and kit parts must reproduce published films (video/_shared/KIT.md).
  if (path.startsWith('video/_shared/kit/parts/') || /^video\/.*\.html$/u.test(path)) return false;
  if (code.test(path) || /\.(?:css|sh)$/u.test(path)) return true;
  return contributorFile(path);
}

function contributorFile(path: string): boolean {
  // Lesson pages have their own source check. Localized copies carry the translations.
  if (path.startsWith('docs/pages/') || /\.(?:ru|he)\.md$/u.test(path)) return false;
  // This historical assignment is a Russian lesson example.
  if (path === 'scripts/guides/legacy-tz-2021.md') return false;
  return prose(path);
}

function prose(path: string): boolean {
  if (path.startsWith('openspec/')) return !legacy(path);
  if (path.startsWith('video/')) return path.endsWith('.md') && videoProse(path);
  if (path.endsWith('.md')) return true;
  return settings(path);
}

function settings(path: string): boolean {
  if (!path.includes('/')) {
    return (
      /\.(?:ya?ml|jsonc?|toml|ini|conf|properties)$/u.test(path) ||
      /^\.(?:editorconfig|gitattributes|gitignore|npmrc|nvmrc|prettierignore|[a-z]+rc)$/u.test(path)
    );
  }
  return (
    /^(?:docs|skills|\.github)\//u.test(path) &&
    !/\.(?:gif|png|webp|jpe?g|mp4|woff2?)$/iu.test(path)
  );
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
  if (!staged && !existsSync(path)) {
    console.error(`${path}: missing from the working tree`);
    process.exitCode = 1;
    return;
  }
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
