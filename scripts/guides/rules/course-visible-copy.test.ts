import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import { isGuideId } from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { renderLesson } from '../../../docs/pages/sdlc-development/guides/renderer/page/lesson.ts';
import { withoutComments, withoutElements } from '../../lib/html-text.ts';
import { readPageSource } from '../../site/build/pages/page-parts.ts';
import { guideContent } from '../guide-content.ts';

const root = resolve(import.meta.dirname, '../../..');

const checkVisibleCourseText = (file: string, html: string, violations: string[]): void => {
  const content = withoutElements(withoutComments(html), ['script', 'style']);
  const readerAttributes = [
    ...content.matchAll(/\b(?:content|alt|title|aria-label)\s*=\s*(["'])([^]*?)\1/giu),
  ]
    .map((match) => match[2])
    .join(' ');
  const visible = `${content.replace(/<[^>]+>/gu, ' ')} ${readerAttributes}`
    .replace(/&nbsp;/giu, ' ')
    .replace(/&#(x[0-9a-f]+|\d+);/giu, (_, code: string) =>
      String.fromCodePoint(
        code[0]?.toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code),
      ),
    );
  for (const match of visible.matchAll(
    /(?<![а-яё])ступен(?:ь|и|ей|ям|ями|ях|ью|ю)\s*(?:№\s*)?(?:[RС]\s*)?\d+(?:\s*[–—-]\s*(?:[RС]\s*)?\d+)?|блок(?:ом)?\s*0[аa]/giu,
  )) {
    violations.push(`${file}: ${match[0]}`);
  }
};

await test('visible course pages use titles instead of numbered block labels', async () => {
  const directory = resolve(root, 'docs/pages/sdlc-development');
  const files = [
    'index.html',
    ...(await readdir(resolve(directory, 'guides')))
      .filter((file) => file.endsWith('.html'))
      .map((file) => `guides/${file}`),
    'corporate-resources.html',
    'examples/credit-calculator.html',
    'guides/examples/credit-calculator-intents/README.md',
  ];
  const violations: string[] = [];
  for (const file of files)
    checkVisibleCourseText(
      file,
      file.endsWith('.html')
        ? await readPageSource(resolve(directory, file))
        : await readFile(resolve(directory, file), 'utf8'),
      violations,
    );
  // The page shells get their lesson from the course data.
  for (const stage of Object.keys(guideContent.stages).filter(isGuideId)) {
    const { hero, rationale, body, footerLinks } = renderLesson(guideContent, stage, '');
    const header: Readonly<Record<string, string | boolean>> = { ...hero };
    checkVisibleCourseText(
      `rendered guide ${stage}`,
      [...Object.values(header), rationale, body, footerLinks].join('\n'),
      violations,
    );
  }
  assert.deepEqual(
    violations,
    [],
    'reader-facing copy, including descriptions, must use titles or R codes',
  );
});
