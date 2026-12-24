import assert from 'node:assert/strict';
import { posix } from 'node:path';
import test from 'node:test';

import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  MOVED_ANCHORS,
  movedAnchor,
} from '../../../../docs/pages/sdlc-development/guides/moved-anchors.ts';
import { planLearningSite } from '../../build/build-learning-pages.ts';

const FOLDERS: Readonly<Record<string, string>> = {
  'intent.html': 'guides',
  'index.html': 'guides',
  'intent-maturity-map.html': '',
};

const built = new Map(
  (await planLearningSite()).flatMap((entry) =>
    'content' in entry && entry.path.endsWith('.html')
      ? [[entry.path, entry.content] as const]
      : [],
  ),
);

const pageAt = (path: string): string => {
  const html = built.get(`en/${path}`);
  assert.ok(html, `no page ${path}`);
  return html;
};

const resolves = (folder: string, target: string): boolean => {
  const [file = '', id] = target.split('#');
  const html = pageAt(posix.join(folder, file));
  return id === undefined || html.includes(` id="${id}"`);
};

for (const [page, anchors] of Object.entries(MOVED_ANCHORS))
  await test(`${page}: every old anchor opens a place that exists`, () => {
    const folder = FOLDERS[page];
    assert.ok(folder !== undefined, page);
    const source = pageAt(posix.join(folder, page));
    assert.match(source, /map-progress\.js/u, 'the page loads the script that follows old links');
    assert.deepEqual(
      Object.keys(anchors).filter((anchor) => source.includes(` id="${anchor}"`)),
      [],
      'the page keeps none of these places',
    );
    assert.deepEqual(
      Object.values(anchors).filter((target) => !resolves(folder, target)),
      [],
      'every address exists',
    );
  });

await test('every former row of the course map is on the page or has a new address', () => {
  const intent = /^i\d$/u;
  const codes = [...courseNames.route, ...courseNames.branches, ...courseNames.extras]
    .filter(({ id }) => !intent.test(id))
    .map(({ code }) => `map-${code}`);
  assert.equal(codes.length, 17);
  const page = pageAt('guides/index.html');
  const former = [
    ...codes,
    ...['guide-content', 'course-map', 'course-map-title', 'progress-panel'],
    ...['maturity-levels', 'maturity-levels-title', 'intent-course', 'intent-course-title'],
    ...['course-introduction-title', 'git-process-title', 'acceptance-rule'],
    ...['acceptance-rule-title', 'why-markdown-git', 'comparison-title', 'git-rationale-title'],
    ...['specification-bridge-title', 'star-route-title', 'star-route-team-title'],
    ...['star-route-new-title', 'star-route-legacy-title', 'implementation', 'route-outcome-title'],
  ];
  assert.deepEqual(
    former.filter(
      (id) =>
        page.split(` id="${id}"`).length !== 2 &&
        movedAnchor('/en/guides/index.html', id) === undefined,
    ),
    [],
  );
});

await test('an address of a folder is its index page, and an unknown anchor stays where it is', () => {
  assert.equal(
    movedAnchor('/en/guides/', 'maturity-levels'),
    movedAnchor('/en/guides/index.html', 'maturity-levels'),
  );
  assert.equal(movedAnchor('/en/guides/index.html', 'course-map'), undefined);
  assert.equal(movedAnchor('/en/guides/index.html', 'toString'), undefined);
  assert.equal(movedAnchor('/en/guides/s1-git.html', 'acceptance-rule'), undefined);
});
