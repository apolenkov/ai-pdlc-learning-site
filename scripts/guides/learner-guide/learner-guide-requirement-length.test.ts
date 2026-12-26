import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { glob, readFile } from 'node:fs/promises';
import test from 'node:test';

import { isGuideId } from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { steps as renderSteps } from '../../../docs/pages/sdlc-development/guides/renderer/page/steps.ts';
import { withoutTags } from '../../lib/html-text.ts';
import { guideContent } from '../guide-content.ts';

// Mirrors buildCodeFenceMask of OpenSpec 2.3.0: a backtick opener's info string has no
// backtick, and only a bare fence of the same character and at least its length closes.
const inlineCodeFence = (fence: string, info: string): boolean =>
  fence.startsWith('`') && info.includes('`');

const openFence = (line: string): { marker: string; length: number } | null => {
  const open = /^\s*(`{3,}|~{3,})(.*)/u.exec(line);
  const fence = open?.[1] ?? '';
  if (fence === '' || inlineCodeFence(fence, open?.[2] ?? '')) return null;
  return { marker: fence.charAt(0), length: fence.length };
};

const closesFence = (line: string, open: { marker: string; length: number }): boolean => {
  const close = /^\s*(`{3,}|~{3,})\s*$/u.exec(line)?.[1] ?? '';
  return close.startsWith(open.marker) && close.length >= open.length;
};

function fenceMask(lines: string[]): boolean[] {
  const mask: boolean[] = [];
  let open: { marker: string; length: number } | null = null;
  for (const line of lines) {
    if (open === null) {
      open = openFence(line);
      mask.push(open !== null);
    } else {
      if (closesFence(line, open)) open = null;
      mask.push(true);
    }
  }
  return mask;
}

// Mirrors extractRequirementBody of OpenSpec 2.3.0: fenced lines are skipped, the body
// ends at the next header, and blank and **Key**: metadata lines do not count.
function requirementBody(lines: string[]): string {
  const mask = fenceMask(lines);
  const stop = lines.findIndex((line, index) => !mask[index] && /^#{1,6}\s/u.test(line));
  const visible = lines
    .slice(0, stop < 0 ? lines.length : stop)
    .filter((_line, index) => !mask[index])
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const metadata = visible.filter((line) => /^\*\*[^*]+\*\*:/u.test(line));
  const captured = visible.filter((line) => !/^\*\*[^*]+\*\*:/u.test(line));
  return (captured.length > 0 ? captured : metadata).join('\n');
}

const countParagraphs = (paragraphs: string[], heading: string, source: string): number => {
  const rules = paragraphs.map((paragraph) => paragraph.trim()).filter((rule) => rule !== '');
  for (const rule of rules)
    assert.ok(rule.length <= 500, `${source} / ${heading}: ${rule.length} characters (limit 500)`);
  return rules.length;
};

function checkRequirements(markdown: string, source: string): number {
  let count = 0;
  let inRequirementsSection = false;
  let offset = 0;
  for (const section of markdown.split(/^(?=#{1,6}[ \t]|`{3}|~{3})/mu)) {
    const start = offset;
    offset += section.length;
    const [heading = '', ...lines] = section.split(/\r?\n/u);
    if (/^#{1,2}[ \t]/u.test(heading))
      inRequirementsSection = heading === '## Требования и сценарии';
    // The plain course template has its own paragraph limit. OpenSpec checks Requirement bodies.
    if (inRequirementsSection && heading === '### ПРАВИЛА')
      count += countParagraphs(lines.join('\n').split(/\n\s*\n/u), heading, source);
    else if (/^###\s+Requirement:/iu.test(heading))
      count += countParagraphs(
        [requirementBody(markdown.slice(start).split(/\r?\n/u).slice(1))],
        heading,
        source,
      );
  }
  return count;
}

await test('requirement text is counted like the OpenSpec 2.3.0 body reader', () => {
  const sample = (fence: string[], tail: number) =>
    [
      '### Requirement: Fenced example',
      '',
      `The system SHALL ${'x'.repeat(283)}`,
      '',
      ...fence,
      '',
      'y'.repeat(tail),
      '',
      '#### Scenario: Example',
    ].join('\n');
  const block = ['```', 'code that OpenSpec skips', '```'];
  assert.equal(checkRequirements(sample(block, 199), 'block'), 1);
  assert.throws(() => checkRequirements(sample(block, 206), 'block'), /507 characters/u);
  // A shorter fence inside a longer block does not close it.
  const nested = ['````', '```', 'still code', '````'];
  assert.throws(() => checkRequirements(sample(nested, 206), 'nested'), /507 characters/u);
  // ```npm test``` is inline code, so OpenSpec counts it as text.
  assert.throws(
    () => checkRequirements(sample(['```npm test```'], 191), 'inline'),
    /507 characters/u,
  );
});

await test('the step for writing a delta explains strict headings, scenario steps and the requirement length limit', () => {
  const step = guideContent.stages['3'].steps.find((item) =>
    item.title.replaceAll('\u00a0', ' ').includes('Соберите накопительные требования и план'),
  );
  assert.ok(step, 'missing requirements step');
  const text = withoutTags(renderSteps([step], '3', '')).replace(/\s+/gu, ' ');
  for (const section of ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED']) {
    assert.ok(text.includes(`## ${section} Requirements`));
  }
  assert.match(text, /openspec validate --strict/u);
  assert.match(text, /missing a WHEN\/GIVEN step[^.]*WHEN или условие GIVEN/u);
  assert.match(text, /missing a THEN step[^.]*результат[^.]*THEN/u);
  assert.match(text, /текст каждого требования 500 символами/u);
  assert.match(text, /Заголовок и сценарии в этот предел не входят/u);
});

function checkCodeBlocks(html: string, source: string): number {
  let count = 0;
  for (const [, code = ''] of html.matchAll(
    /<pre\b[^>]*>\s*<code\b[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/giu,
  )) {
    const markdown = code.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    count += checkRequirements(markdown, source);
  }
  return count;
}

/** Every requirement body of one rendered document, checked through the OpenSpec mirror. */
const checkDocumentFile = async (path: string): Promise<void> => {
  const content = await readFile(path, 'utf8');
  if (path.endsWith('.md')) checkRequirements(content, path);
  else checkCodeBlocks(content, path);
};

/** A document glob must match files, and every file it matches must pass the length checks. */
const checkDocumentPattern = async (pattern: string): Promise<void> => {
  let matched = false;
  for await (const path of glob(pattern)) {
    matched = true;
    await checkDocumentFile(path);
  }
  assert.ok(matched, `no files matched ${pattern}`);
};

await test('OpenSpec requirement bodies and plain course template rules fit their length limits', async () => {
  for (const [id, guide] of Object.entries(guideContent.stages)) {
    assert.ok(isGuideId(id));
    const count = checkCodeBlocks(renderSteps(guide.steps, id, ''), id);
    if (['1', '2', '3'].includes(id)) assert.ok(count > 0, `no requirements found in ${id}`);
  }
  // The legacy stage keeps its finished specification in a separate example file.
  const legacyAnswer =
    'docs/pages/sdlc-development/guides/examples/legacy-calculator/baseline-current-state.md';
  assert.ok(checkRequirements(await readFile(legacyAnswer, 'utf8'), legacyAnswer) > 0);
  await Promise.all(
    [
      'docs/pages/sdlc-development/**/*.{md,html}',
      'standards/sdlc-analysis-standard/examples/**/*.{md,html}',
      'standards/sdlc-analysis-standard/templates/**/*.{md,html}',
    ].map((pattern) => checkDocumentPattern(pattern)),
  );
});

await test('plain specification rules are trimmed paragraphs under the requirements heading', () => {
  const example = (rule: string) =>
    `## Требования и сценарии\n### ПРАВИЛА\nПервое правило.\n\n  ${rule}  \n\n## Пояснения\n### ПРАВИЛА\n${'x'.repeat(600)}`;
  assert.equal(checkRequirements(example('a'.repeat(500)), 'template'), 2);
  assert.throws(() => checkRequirements(example('a'.repeat(501)), 'template'), /501 characters/u);
});

await test('the 500-character limit includes continuation lines and excludes scenarios', () => {
  const example = (body: string) =>
    `### Requirement: Sample\n\n${body}\n\n#### Scenario: Sample\n- **THEN** ${'x'.repeat(550)}`;
  const body = `${'a'.repeat(250)}\n${'b'.repeat(249)}`;
  assert.equal(checkRequirements(example(body), 'boundary'), 1);
  assert.throws(() => checkRequirements(example(body + 'c'), 'boundary'), /501 characters/u);
});
