// Tracked-file and line checks adapted from code-scanner's tools/docs/lang-check.ts.
// See CONTRIBUTING.md for the language policy.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

import ts from 'typescript';

const localized = /[\p{Script=Cyrillic}\p{Script=Hebrew}]/u;
const code = /\.[cm]?[jt]sx?$/u;
// Preserve the original Russian requirements, archived decisions and changes already
// in progress when the language switched. New files in these directories must pass.
const legacySpecs = new Set([
  'openspec/changes/archive/2026-12-23-shorter-course-map/proposal.md',
  'openspec/changes/archive/2026-12-23-shorter-course-map/specs/course-home/spec.md',
  'openspec/changes/archive/2026-12-23-shorter-course-map/specs/course-landing/spec.md',
  'openspec/changes/archive/2026-12-23-shorter-course-map/specs/machine-readable-course-framing/spec.md',
  'openspec/changes/archive/2026-12-23-shorter-course-map/specs/reader-progress-ui/spec.md',
  'openspec/changes/archive/2026-12-23-shorter-course-map/specs/reference-pages/spec.md',
  'openspec/changes/archive/2026-12-23-shorter-course-map/tasks.md',
  'openspec/changes/archive/2026-12-24-add-glossary-search/proposal.md',
  'openspec/changes/archive/2026-12-24-add-glossary-search/specs/reference-pages/spec.md',
  'openspec/changes/archive/2026-12-24-add-glossary-search/tasks.md',
  'openspec/changes/archive/2026-12-24-add-not-found-page/proposal.md',
  'openspec/changes/archive/2026-12-24-add-not-found-page/specs/not-found-page/spec.md',
  'openspec/changes/archive/2026-12-24-add-not-found-page/tasks.md',
  'openspec/changes/archive/2026-12-24-add-reading-page/proposal.md',
  'openspec/changes/archive/2026-12-24-add-reading-page/specs/reference-pages/spec.md',
  'openspec/changes/archive/2026-12-24-add-reading-page/tasks.md',
  'openspec/changes/archive/2026-12-24-keyboard-and-screen-reader-access/proposal.md',
  'openspec/changes/archive/2026-12-24-keyboard-and-screen-reader-access/specs/page-access/spec.md',
  'openspec/changes/archive/2026-12-24-keyboard-and-screen-reader-access/tasks.md',
  'openspec/changes/archive/2026-12-24-lesson-example-before-task/proposal.md',
  'openspec/changes/archive/2026-12-24-lesson-example-before-task/specs/course-practice-guidance/spec.md',
  'openspec/changes/archive/2026-12-24-lesson-example-before-task/tasks.md',
  'openspec/changes/archive/2026-12-24-readable-course-figures/proposal.md',
  'openspec/changes/archive/2026-12-24-readable-course-figures/specs/course-layout/spec.md',
  'openspec/changes/archive/2026-12-24-readable-course-figures/tasks.md',
  'openspec/changes/archive/2026-12-24-self-check-item-answers/proposal.md',
  'openspec/changes/archive/2026-12-24-self-check-item-answers/specs/reader-progress-ui/spec.md',
  'openspec/changes/archive/2026-12-24-self-check-item-answers/tasks.md',
  'openspec/changes/en-picture-course-films/batch-1.md',
  'openspec/changes/en-picture-course-films/batch-2.md',
  'openspec/changes/en-picture-course-films/batch-3.md',
  'openspec/changes/en-picture-course-films/batch-4.md',
  'openspec/changes/en-picture-course-films/batch-5.md',
  'openspec/changes/en-picture-course-films/design.md',
  'openspec/changes/en-picture-course-films/proposal.md',
  'openspec/changes/en-picture-course-films/publication.md',
  'openspec/changes/en-picture-course-films/specs/course-film-language-pilot/spec.md',
  'openspec/changes/en-picture-course-films/tasks.md',
  'openspec/changes/publish-en-he-video-captions/design.md',
  'openspec/changes/publish-en-he-video-captions/proposal.md',
  'openspec/changes/publish-en-he-video-captions/specs/course-caption-delivery/spec.md',
  'openspec/changes/publish-en-he-video-captions/tasks.md',
  'openspec/changes/upgrade-course-openspec-230/design.md',
  'openspec/changes/upgrade-course-openspec-230/proposal.md',
  'openspec/changes/upgrade-course-openspec-230/specs/course-openspec/spec.md',
  'openspec/changes/upgrade-course-openspec-230/tasks.md',
  'openspec/specs/architecture-review/spec.md',
  'openspec/specs/bilingual-course/spec.md',
  'openspec/specs/course-assets/spec.md',
  'openspec/specs/course-caption-delivery/spec.md',
  'openspec/specs/course-film-audio-delivery/spec.md',
  'openspec/specs/course-film-render/spec.md',
  'openspec/specs/course-film-sources/spec.md',
  'openspec/specs/course-header/spec.md',
  'openspec/specs/course-home/spec.md',
  'openspec/specs/course-landing/spec.md',
  'openspec/specs/course-layout/spec.md',
  'openspec/specs/course-openspec/spec.md',
  'openspec/specs/course-practice-guidance/spec.md',
  'openspec/specs/course-tooling/spec.md',
  'openspec/specs/hebrew-course/spec.md',
  'openspec/specs/intent-stage-course/spec.md',
  'openspec/specs/intent-structure/spec.md',
  'openspec/specs/landing-route-film/spec.md',
  'openspec/specs/learner-tool-route/spec.md',
  'openspec/specs/machine-readable-course-framing/spec.md',
  'openspec/specs/not-found-page/spec.md',
  'openspec/specs/page-access/spec.md',
  'openspec/specs/page-parts/spec.md',
  'openspec/specs/pages-output-safety/spec.md',
  'openspec/specs/published-text-check/spec.md',
  'openspec/specs/reader-progress-ui/spec.md',
  'openspec/specs/reader-progress/spec.md',
  'openspec/specs/reference-pages/spec.md',
  'openspec/specs/source-quality/spec.md',
  'openspec/specs/third-party-notices/spec.md',
  'openspec/specs/video-sources/spec.md',
  'openspec/specs/voice-synthesis/spec.md',
]);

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
  if (path.startsWith('openspec/')) return !legacySpecs.has(path);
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
