import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const ROOT = resolve(import.meta.dirname, '../..');
const PAGES = 'docs/pages/sdlc-development/';
const TEXT_FILE = /\.(?:css|html|js|json|md|svg|ts|vtt)$/u;
const TRANSLATION = /\.(?:ru|he)\.[a-z]+$/u;

type Lines = Readonly<Record<string, number>>;

/** Route codes of preparation and practice steps: identifiers that the films and the addresses share. */
const ROUTE_CODES: Lines = {
  'course-names.json': 21,
  'guides/index/course-map.html': 1,
  'guides/intent/course-map.html': 1,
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
  'guides/learning-enhancements/08-course-map-and-rhythm.css': 1,
  'guides/metarepository.css': 1,
  'harness-levels.css': 1,
};
/** Documents that quote the Russian practice repository: file text, branch names and commit messages. */
const QUOTED_DOCUMENTS: Lines = {
  'guides/examples/intent-markdown/intent.md': 5,
  'guides/examples/legacy-calculator/baseline-current-state.md': 154,
  'guides/metarepository.md': 3,
  'guides/metarepository/00-sources.md': 18,
  'guides/metarepository/01-steps.md': 2,
};
/** Commands, commit messages, placeholders and file listings of the Russian practice repository. */
const PRACTICE_CODE: Lines = {
  'corporate-resources/01-corporate-cards.html': 1,
  'guides/content/prerequisites.ts': 1,
  'guides/content/stage-0-step-process.ts': 1,
  'guides/content/stage-0a-documents.ts': 5,
  'guides/content/stage-0a-gitlab-entry-step-push.ts': 2,
  'guides/content/stage-0a-gitlab-entry-step-working-copy.ts': 7,
  'guides/content/stage-0a-gitlab-pull.ts': 2,
  'guides/content/stage-0a-gitlab-review-feedback-merge.ts': 1,
  'guides/content/stage-0a-local-branches.ts': 8,
  'guides/content/stage-0a-local-commits.ts': 7,
  'guides/content/stage-0a-local-git.ts': 6,
  'guides/content/stage-0a.ts': 1,
  'guides/content/stage-1-step-publish.ts': 1,
  'guides/content/stage-2-draft-step-check.ts': 1,
  'guides/content/stage-2-entry.ts': 1,
  'guides/content/stage-2-review.ts': 2,
  'guides/content/stage-3-change-step-folder.ts': 1,
  'guides/content/stage-3-change-step-transfer.ts': 1,
  'guides/content/stage-3-preparation-step-rules.ts': 1,
  'guides/content/stage-3-review-step-commit.ts': 2,
  'guides/content/stage-3-review-step-handoff.ts': 1,
  'guides/content/stage-3-star-review-step-handoff-actions.ts': 1,
  'guides/content/stage-3-star-review-step-handoff-advanced.ts': 1,
  'guides/content/stage-4-legacy-step-components.ts': 3,
  'guides/content/stage-4-legacy-step-draft.ts': 1,
  'guides/content/stage-4-legacy-step-review.ts': 1,
  'guides/content/stage-4-new-step-review.ts': 1,
  'guides/content/stage-4-team-step-repositories.ts': 1,
  'guides/content/stage-4-team-step-setup.ts': 1,
  'guides/content/stage-4-team-step-team-day.ts': 1,
  'guides/content/stage-delivery-step-entry.ts': 1,
  'guides/content/stage-delivery-step-preparation.ts': 1,
  'guides/content/stage-i4-acceptance.ts': 2,
  'guides/content/stage-i4.ts': 2,
  'guides/content/stage-release.ts': 1,
  'guides/content/stage-sdd-steps-factory.ts': 1,
  'guides/renderer/handoff.ts': 2,
  'guides/renderer/levels0.ts': 1,
  'guides/renderer/levels0a.ts': 11,
};

const EXCEPTIONS: Lines = {
  ...ROUTE_CODES,
  ...FILMS,
  ...ALL_LANGUAGES,
  ...QUOTED_DOCUMENTS,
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
