// What an open repository must not carry: numbers from the private tracker, the old name of the private
// repository and paths of a developer's machine. Exceptions are listed here, next to the check.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/* The old name in one word or two, with any ending («…elopment»), in Latin or Cyrillic letters. */
const OLD_NAME = /custom(?:\s|&nbsp;|[_-])*dev(?!ic)|кастом(?:\s|-)*дев/iu;

const RULES = [
  {
    name: 'task number',
    // Capitals after anything but a letter or a digit (feat-TASK-<n>); lower case only as a word of its own,
    // so that «microtask-<n>» and «sub-task-<n>» stay ordinary words.
    patterns: [
      /(?<![\p{L}\p{N}])(?:TASK|DECISION)-\d/u,
      /(?<![\p{L}\p{N}_-])(?:task|decision)-\d/iu,
      // Glued to another word by a hyphen or an underscore, lower case needs three digits: a tracker number has them,
      // a style class such as «gantt-task-<n>» does not.
      /(?<![\p{L}\p{N}])(?:task|decision)-\d{3}/iu,
    ],
  },
  { name: 'internal name', patterns: [OLD_NAME] },
  { name: 'local path', patterns: [/~\/work\b|\/Users\/(?!example\/)/u] },
] as const;
export type PublicNameRule = (typeof RULES)[number]['name'];

/** Rules broken by a text or a path. */
export const publicNameProblems = (text: string): PublicNameRule[] =>
  RULES.filter(({ patterns }) => patterns.some((pattern) => pattern.test(text))).map(
    ({ name }) => name,
  );

interface Exception {
  readonly reason: string;
  readonly files: readonly string[];
}

/** Files that may still carry the internal name. The other rules apply to them as well. */
const NAME_EXCEPTIONS: readonly Exception[] = [
  {
    reason:
      'The settings folder of the maintainer lives outside the repository and keeps this name (CONTRIBUTING.md).',
    files: [
      'CONTRIBUTING.md',
      'scripts/gates/corp-guard.ts',
      'scripts/gates/corp-guard.test.ts',
      'scripts/gates/published-text.ts',
      'scripts/gates/site-requests.test.ts',
    ],
  },
  {
    reason:
      'The second menu mode (COURSE_NAV) is still called by this name; it goes when the mode is renamed.',
    files: [
      'README.md',
      'scripts/site/build/build-learning-output-safety.test.ts',
      'scripts/site/build/pages-route-manifest.ts',
      'scripts/site/navigation/course-names-contract.test.ts',
      'scripts/site/navigation/site-navigation-contract.test.ts',
      'scripts/site/navigation/site-navigation-contract.ts',
      'scripts/site/pages/analytics-deck-language-switch.test.ts',
      'scripts/site/pages/course-maturity-routes.test.ts',
      'scripts/site/pages/stage-maturity-pages.ts',
      'scripts/video/player/landing-video.test.ts',
      'scripts/video/release/fetch-guide-video-release.test.ts',
      'scripts/video/release/guide-video-fetch.test.ts',
    ],
  },
  {
    reason: 'Browser storage keys: a new name needs a transfer of the marks learners already have.',
    files: [
      'docs/pages/sdlc-development/route-strip/progress.ts',
      'docs/pages/sdlc-development/route-strip/reading-time.ts',
      'scripts/site/navigation/route-strip-progress.test.ts',
    ],
  },
  {
    reason:
      'Compares the design tokens with the site they came from; it goes with the move to one set of tokens.',
    files: ['scripts/site/layout/design-tokens-baseline.test.ts'],
  },
  {
    reason: 'Sources of a film that is being updated.',
    files: [
      'video/_shared/terms/block-map.json',
      'video/block-map/block-map.en.vtt',
      'video/block-map/block-map.he.vtt',
      'video/block-map/block-map.vtt',
      'video/block-map/course-film/en-audio.en.vtt',
      'video/block-map/course-film/en-audio.he.vtt',
      'video/block-map/course-film/en-audio.ru.vtt',
      'video/block-map/course-film/ru-audio.en.vtt',
      'video/block-map/course-film/ru-audio.he.vtt',
      'video/block-map/course-film/ru-audio.ru.vtt',
      'video/block-map/film/compositions/scene-0m.html',
      'video/block-map/film/index.html',
      'video/block-map/pilot-en/scenes.json',
      'video/block-map/storyboard.md',
    ],
  },
];

export interface PublicNamesReport {
  /** «file: rule» for every rule a tracked file or its path breaks without an exception. */
  readonly problems: readonly string[];
  /** Exceptions whose file is gone or no longer carries the name: delete them from the list. */
  readonly stale: readonly string[];
}

/** Checks the paths and the text of every file Git tracks under root. */
export const checkPublicNames = (
  root: string,
  exceptions: readonly Exception[] = NAME_EXCEPTIONS,
): PublicNamesReport => {
  const excepted = new Set(exceptions.flatMap(({ files }) => files));
  const used = new Set<string>();
  const problems: string[] = [];
  const tracked = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8' });
  for (const file of tracked.split('\0')) {
    // A file deleted from disk but not yet from the index has no text to check.
    if (!file || !existsSync(resolve(root, file))) continue;
    const bytes = readFileSync(resolve(root, file));
    // Git's own test for a binary file: a zero byte near the start.
    const text = bytes.subarray(0, 8000).includes(0) ? '' : bytes.toString('utf8');
    for (const rule of publicNameProblems(`${file}\n${text}`)) {
      if (rule === 'internal name' && excepted.has(file)) used.add(file);
      else problems.push(`${file}: ${rule}`);
    }
  }
  return { problems, stale: [...excepted].filter((file) => !used.has(file)) };
};
