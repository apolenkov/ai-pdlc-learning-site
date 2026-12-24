import assert from 'node:assert/strict';
import test from 'node:test';

import { planLearningSite } from '../../site/build/build-learning-pages.ts';
import { editionPages } from './untranslated-text.ts';

const entries = await planLearningSite();
const CODE = /<(pre|code|script|style)\b[^>]*>[\s\S]*?<\/\1>/gu;
const CYRILLIC = /\p{Script=Cyrillic}{2,}/u;
/** The switch of the language names itself in its own letters. */
const OWN_NAME = /Русский/gu;
/** Lines of the practice repository stay Russian in code; the page has to say so. */
const SAYS_RUSSIAN = {
  'en/': /\bin Russian\b/u /** «In Russian» in Hebrew. */,
  'he/': /\u05D1\u05E8\u05D5\u05E1\u05D9\u05EA/u,
} as const;

/** What a reader sees or hears: the text and the named attributes, not addresses and ids. */
const SPOKEN = /\s(?:aria-label|title|alt|placeholder)="([^"]*)"/gu;
const readable = (html: string): string => {
  const shown = html.replace(CODE, ' ').replace(OWN_NAME, ' ');
  const spoken = [...shown.matchAll(SPOKEN)].map(([, value]) => value);
  return `${shown.replace(/<[^>]*>/gu, ' ')} ${spoken.join(' ')}`;
};
const russianInCode = (html: string): boolean =>
  [...html.matchAll(CODE)].some(
    ([block, tag]) => (tag === 'pre' || tag === 'code') && CYRILLIC.test(block),
  );

for (const folder of ['en/', 'he/'] as const) {
  await test(`no Russian text outside code on the ${folder} pages`, () => {
    const pages = editionPages(entries, folder);
    assert.ok(pages.length > 40);
    assert.deepEqual(
      pages.filter(({ html }) => CYRILLIC.test(readable(html))).map(({ path }) => path),
      [],
    );
  });

  await test(`a ${folder} page that shows Russian code says that the practice files are Russian`, () => {
    const silent = editionPages(entries, folder).filter(
      ({ html }) => russianInCode(html) && !SAYS_RUSSIAN[folder].test(readable(html)),
    );
    assert.deepEqual(
      silent.map(({ path }) => path),
      [],
    );
  });
}
