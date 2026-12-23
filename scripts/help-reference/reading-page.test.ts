import assert from 'node:assert/strict';
import test from 'node:test';

import { readPageSource } from '../site/build/page-parts.ts';
import { readingArticles } from './reading-articles.ts';
import { readingShortLists, readingSteps } from './reading-lists.ts';

await test('each picked article stands under one course step, three per role come first', () => {
  const listed = readingSteps.flatMap(({ articles }) => articles);
  assert.deepEqual([...listed].sort(), Object.keys(readingArticles).sort());
  assert.equal(readingShortLists.length, 3);
  for (const { title, articles } of readingShortLists) {
    assert.equal(articles.length, 3, title);
    for (const key of articles) assert.ok(listed.includes(key), `${title}: ${key}`);
  }
});

await test('article titles are marked as English and every step links to a course page', async () => {
  const html = await readPageSource('reading.html');
  const outside = [...html.matchAll(/<a href="https:[^>]*>/gu)].map(([tag]) => tag);
  assert.equal(outside.length, Object.keys(readingArticles).length + 9);
  for (const tag of outside) assert.match(tag, / lang="en" dir="ltr" /u);
  for (const { lesson } of readingSteps) assert.ok(html.includes(`<a href="./${lesson}">`), lesson);
});
