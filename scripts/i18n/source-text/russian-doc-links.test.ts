import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import test from 'node:test';

import { markdownTargets } from '../../lib/markdown-links.ts';
import { extractMarkdownArtifactIdentifiers } from '../parity/bilingual-literals.ts';

const ROOT = resolve(import.meta.dirname, '../../..');
const DOCS = resolve(ROOT, 'docs');

/** Problems of the links in one Russian file: a missing target, or an English file that has a Russian pair. */
const linkProblems = (file: string, text: string): string[] =>
  markdownTargets(text).flatMap((target) => {
    const path = resolve(dirname(file), target);
    if (!existsSync(path)) return [`${target}: no such file`];
    const russian = path.replace(/\.md$/u, '.ru.md');
    return !path.endsWith('.ru.md') && existsSync(russian)
      ? [`${target}: use ${relative(dirname(file), russian).split(sep).join('/')}`]
      : [];
  });

await test('Russian files in docs link to existing files and to Russian versions', async () => {
  const problems: string[] = [];
  for (const name of await readdir(DOCS, { recursive: true })) {
    if (!name.endsWith('.ru.md')) continue;
    const file = resolve(DOCS, name);
    for (const problem of linkProblems(file, await readFile(file, 'utf8')))
      problems.push(`${relative(ROOT, file).split(sep).join('/')} -> ${problem}`);
  }
  assert.deepEqual(problems, []);
});

await test('a Russian file name counts as the file it translates', () => {
  const russian =
    'Смотрите [ответы](../credit/request-and-answers.ru.md) и request-and-answers.ru.md.';
  const english = 'See [answers](../credit/request-and-answers.md) and request-and-answers.md.';
  assert.deepEqual(
    extractMarkdownArtifactIdentifiers(english).sort(),
    extractMarkdownArtifactIdentifiers(russian).sort(),
  );
  assert.notDeepEqual(
    extractMarkdownArtifactIdentifiers(english.replaceAll('request-and-answers', 'answers')).sort(),
    extractMarkdownArtifactIdentifiers(russian).sort(),
  );
});
