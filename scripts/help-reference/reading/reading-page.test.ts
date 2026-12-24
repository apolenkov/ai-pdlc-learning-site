import assert from 'node:assert/strict';
import test from 'node:test';

import { readPageSource } from '../../site/build/pages/page-parts.ts';
import { readingArticles } from './reading-articles.ts';
import { readingShortLists, readingSteps } from './reading-lists.ts';

await test('each picked article stands under one course step, three per role come first', () => {
  const listed = readingSteps.flatMap(({ articles }) => articles);
  assert.deepEqual([...listed].sort(), Object.keys(readingArticles).sort());
  assert.equal(readingShortLists.length, 3);
  for (const { title, picks } of readingShortLists) {
    assert.equal(picks.length, 3, title);
    for (const { article } of picks) assert.ok(listed.includes(article), `${title}: ${article}`);
  }
});

await test('each short-list article names a task and the lesson where to do it', async () => {
  const html = await readPageSource('reading.html');
  const rows = [
    ...html.matchAll(
      /<li><a href="([^"]+)"[^>]*>[^<]+<\/a><p><strong>After reading:<\/strong> <span>[^<]+<\/span><br><span>Where to do it:<\/span> <a href="\.\/([^"]+)">/gu,
    ),
  ].map(([, article, lesson]) => [article, lesson]);
  const expected = readingShortLists.flatMap(({ picks }) =>
    picks.map(({ article, at }) => [
      readingArticles[article].url,
      at?.lesson ?? readingSteps.find(({ articles }) => articles.includes(article))?.lesson,
    ]),
  );
  assert.deepEqual(rows, expected);
  // A task needs a lesson with steps to do; an overview page of the course has none.
  for (const [, lesson] of rows) assert.match(lesson ?? '', /^guides\//u);
});

await test('the articles of every course step are folded until the reader opens them', async () => {
  const html = await readPageSource('reading.html');
  assert.equal(
    html.match(/<details class="reading-step"><summary>/gu)?.length,
    readingSteps.length,
  );
});

await test('article titles are marked as English and every step links to a course page', async () => {
  const html = await readPageSource('reading.html');
  const outside = [...html.matchAll(/<a href="https:[^>]*>/gu)].map(([tag]) => tag);
  assert.equal(outside.length, Object.keys(readingArticles).length + 9);
  for (const tag of outside) assert.match(tag, / lang="en" dir="ltr" /u);
  for (const { lesson } of readingSteps) assert.ok(html.includes(`<a href="./${lesson}">`), lesson);
});
