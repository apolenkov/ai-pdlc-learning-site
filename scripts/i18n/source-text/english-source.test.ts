import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const ROOT = resolve(import.meta.dirname, '../../..');
const PAGES = 'docs/pages/sdlc-development/';
const TEXT_FILE = /\.(?:css|html|js|json|md|svg|ts|vtt)$/u;
const TRANSLATION = /\.(?:ru|he)\.[a-z]+$/u;

type Lines = Readonly<Record<string, number>>;

/** Route codes of preparation and practice steps: identifiers that the films and the addresses share. */
const ROUTE_CODES: Lines = {
  'course-names.json': 21,
  'guides/index/course-map.html': 1,
  'guides/intent/course-map.html': 1,
  'guides/moved-anchors.ts': 10,
  'guides/preparation/course-map.html': 1,
  'guides/route-steps.json': 20,
};
/** Films are recorded in Russian: their captions, chapters and production notes. */
const FILMS: Lines = {
  'guides/assets/video/block-0a.chapters.json': 24,
  'guides/assets/video/block-0a.vtt': 136,
  'guides/assets/video/video-manifest.json': 3,
};
/** Files that hold the text of every language side by side. */
const ALL_LANGUAGES: Lines = {
  'guides/assets/video/chapters.ts': 1,
  'guides/assets/video/player-copy.ts': 11,
  'og-cover.svg': 1,
  'guides/learning-enhancements/10-reading-blocks.css': 1,
  'guides/metarepository.css': 1,
  'harness-levels.css': 1,
};
/** Addresses of headings in the Russian practice repository and its files, which its own check reads word for word. */
const PRACTICE_CODE: Lines = {
  'guides/content/stage-0/stage-0-step-process.ts': 1,
  'guides/content/stage-2/stage-2-draft-step-check.ts': 1,
  'guides/content/stage-3/change/stage-3-change-step-transfer.ts': 1,
  'guides/content/stage-3/preparation/stage-3-preparation-step-rules.ts': 2,
  'guides/content/stage-delivery/stage-delivery-step-preparation.ts': 1,
  'guides/content/stage-sdd/stage-sdd-steps-factory.ts': 1,
};

const EXCEPTIONS: Lines = {
  ...ROUTE_CODES,
  ...FILMS,
  ...ALL_LANGUAGES,
  ...PRACTICE_CODE,
};

const pageSources = (): string[] =>
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', PAGES], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((path) => TEXT_FILE.test(path) && !TRANSLATION.test(path))
    .map((path) => path.slice(PAGES.length));

const russianLines = (text: string): number =>
  text.split('\n').filter((line) => /\p{Script=Cyrillic}/u.test(line)).length;

await test('page sources are English: Russian text stays only where the tables above name it', () => {
  const found = Object.fromEntries(
    pageSources()
      .map((path): [string, number] => [
        path,
        russianLines(readFileSync(resolve(ROOT, PAGES, path), 'utf8')),
      ])
      .filter(([, lines]) => lines > 0),
  );
  // The Russian text of a page belongs to data/i18n/ru or to the .ru.* file next to the English one.
  assert.deepEqual(found, EXCEPTIONS);
});

await test('a Russian phrase in an English source is noticed', () => {
  assert.equal(russianLines('<p>Read the step</p>\n<p>Прочитайте шаг</p>\n'), 1);
  assert.equal(russianLines('<p>Read the step · 10 000 ₽</p>'), 0);
});
