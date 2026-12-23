import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { readPageSource } from '../build/page-parts.ts';

const page = await readPageSource('docs/pages/sdlc-development/guides/index.html');

/** The heading of the map row that holds an element with this id. */
const rowHeading = (id: string): string =>
  [...page.matchAll(/<h4>[^]*?<\/h4>/gu)]
    .map(([heading]) => heading)
    .find((heading) => heading.includes(`id="${id}"`)) ?? '';

await test('the course map is four blocks: the start, the map with progress, the preparation, the acceptance rule', () => {
  const main = page.slice(page.indexOf('<main'));
  assert.deepEqual(
    [...main.matchAll(/<section [^>]*aria-labelledby="([^"]+)"/gu)].map(([, id]) => id),
    [
      'course-map-title',
      'progress-panel-title',
      'course-introduction-title',
      'acceptance-rule-title',
    ],
  );
  assert.equal(page.match(/class="btn btn--primary/gu)?.length, 1, 'one main button');
  assert.match(
    page,
    /<a class="btn btn--primary hero-start" href="p1-zachem\.html" data-continue>/u,
  );
  assert.equal(page.match(/id="course-map"/gu)?.length, 1, 'one list of steps');
  assert.doesNotMatch(page, /Для кого|Перед этим|Продолжение гайда/u);
});

await test('every former anchor of the course map is on the page once', () => {
  const codes = [...courseNames.route, ...courseNames.branches, ...courseNames.extras]
    .filter(({ id }) => !/^i\d$/u.test(id))
    .map(({ code }) => `map-${code}`);
  assert.equal(codes.length, 17);
  const anchors = [
    ...codes,
    ...[
      'guide-content',
      'course-map',
      'course-map-title',
      'progress-panel',
      'progress-panel-title',
    ],
    ...['how-to-use-map', 'how-to-use-map-title', 'howto-film'],
    ...['maturity-levels', 'maturity-levels-title'],
    ...['intent-course', 'intent-course-title', 'course-introduction-title', 'git-process-title'],
    ...['acceptance-rule', 'acceptance-rule-title'],
    ...['acceptance-scheme-title', 'acceptance-scheme-desc', 'acceptance-arrow'],
    ...['why-markdown-git', 'comparison-title', 'git-rationale-title'],
    ...['specification-bridge-title', 'star-route-title', 'star-route-team-title'],
    ...['star-route-new-title', 'star-route-legacy-title', 'implementation', 'route-outcome-title'],
  ];
  assert.deepEqual(
    anchors.filter((id) => page.split(` id="${id}"`).length !== 2),
    [],
  );
});

await test('the anchor of a removed section stands at the step that took its content', () => {
  for (const [id, file] of [
    ['why-markdown-git', courseNames.guides['0'].file],
    ['specification-bridge-title', courseNames.guides['3'].file],
    ['star-route-title', courseNames.guides['3-star'].file],
    ['star-route-team-title', courseNames.guides['4-team'].file],
    ['star-route-new-title', courseNames.guides['4-new'].file],
    ['star-route-legacy-title', courseNames.guides['4-legacy'].file],
    ['implementation', courseNames.guides.delivery.file],
  ] as const)
    assert.ok(rowHeading(id).includes(`href="${file}"`), `#${id} leads to ${file}`);
});
