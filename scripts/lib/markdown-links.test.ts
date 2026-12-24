import assert from 'node:assert/strict';
import test from 'node:test';

import { fileTargets, markdownTargets, siteMarkdownLinks } from './markdown-links.ts';

const sample = [
  'See [one](a.md) and [two](dir/b.ru.md#part), [site](https://example.com/c.md).',
  'A [titled](t.md "Title") link, an [angle](<u.md>) link and [see][ref].',
  'Code `[x](skip.md)` is not a link.',
  '```',
  '[y](skip-too.md)',
  '```',
  '~~~',
  '[z](skip-tilde.md)',
  '~~~',
  '[anchor](#top), [page](page.html), [other](z.ru.mdx).',
  '',
  '[ref]: r.ru.md#frag',
].join('\n');

await test('markdownTargets takes links to Markdown files and skips code, URLs and anchors', () => {
  assert.deepEqual(markdownTargets(sample), ['a.md', 'dir/b.ru.md', 't.md', 'u.md', 'r.ru.md']);
});

await test('siteMarkdownLinks renames the links to *.ru.md outside code and nothing else', () => {
  const site = siteMarkdownLinks(sample);
  assert.equal(
    site,
    sample
      .replace('(dir/b.ru.md#part)', '(dir/b.md#part)')
      .replace('[ref]: r.ru.md#frag', '[ref]: r.md#frag'),
  );
  assert.deepEqual(markdownTargets(site), ['a.md', 'dir/b.md', 't.md', 'u.md', 'r.md']);
});

await test('fileTargets takes the paths of links to files and skips code, URLs and anchors', () => {
  assert.deepEqual(fileTargets(sample), [
    'a.md',
    'dir/b.ru.md',
    't.md',
    'u.md',
    'page.html',
    'z.ru.mdx',
    'r.ru.md',
  ]);
});

await test('siteMarkdownLinks keeps URLs, code and look-alike names', () => {
  const text = [
    '[u](https://example.com/a.ru.md) [d](/abs/a.ru.md#x) [m](a.ru.md.md) [e](a.ru.md/b.html)',
    '````',
    '[k](a.ru.md)',
    '```',
    '[k](b.ru.md)',
    '````',
  ].join('\n');
  assert.equal(siteMarkdownLinks(text), text);
});
