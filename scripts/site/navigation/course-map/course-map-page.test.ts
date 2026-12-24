import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import type { CoursePart } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import { stepsOfPart } from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { readPageSource } from '../../build/pages/page-parts.ts';
import { COURSE_MAP_PAGES } from './course-map.ts';

const PAGES: readonly Readonly<{
  part: CoursePart;
  start: string;
  files: readonly string[];
  sections: readonly string[];
}>[] = [
  {
    part: 'preparation',
    start: 'p1-zachem.html',
    files: ['p1-zachem.html', 'p2-git.html', 'p3-sdd.html', 'p4-metarepository.html'],
    sections: ['course-map', 'course-next'],
  },
  {
    part: 'intent',
    start: 'i1-effect.html',
    files: ['i1-effect.html', 'i2-bounds.html', 'i3-plan.html', 'i4-accept.html'],
    sections: ['course-map', 'progress-panel'],
  },
  {
    part: 'analysis',
    start: 's1-git.html',
    files: [
      's1-git.html',
      's2-review.html',
      's3-openspec.html',
      's4-team.html',
      's4-product.html',
      's4a-new.html',
      's4b-legacy.html',
    ],
    sections: ['course-map', 'progress-panel'],
  },
];

/** Files of the lessons the links of a text lead to. */
const lessonLinks = (html: string): string[] =>
  [...html.matchAll(/<a\b[^>]*\shref="([^"#]+)[^"]*"/gu)]
    .map(([, href = '']) => href)
    .filter((href) => Object.values(courseNames.guides).some(({ file }) => file === href));

/** The heading of the page and its content, without the menu. */
const textOf = (html: string): string =>
  html.slice(html.indexOf('<header class="head"'), html.indexOf('</main>'));

for (const { part, start, files, sections } of PAGES) {
  const page = await readPageSource(COURSE_MAP_PAGES[part].page);
  const text = textOf(page);

  await test(`${part}: the page lists only its own steps, each once`, () => {
    const map = text.slice(text.indexOf('<section class="course-map"'));
    const list = map.slice(0, map.indexOf('</section>'));
    assert.deepEqual(lessonLinks(list), files);
    assert.deepEqual(
      stepsOfPart(part).map(({ href }) => href),
      files,
      'the strip and the page show the same steps',
    );
    // Beside the list only the main button and the extra lesson of the preparation lead to lessons.
    const around = text.replace(list, '');
    assert.deepEqual(
      lessonLinks(around),
      part === 'preparation' ? [start, 'p3-sdd.html'] : [start],
    );
  });

  await test(`${part}: the first screen has a name, a result and one main button`, () => {
    assert.equal(page.match(/<h1\b/gu)?.length, 1);
    assert.equal(text.match(/class="head__goal"/gu)?.length, 1);
    assert.equal(page.match(/class="btn btn--primary/gu)?.length, 1, 'one main button');
    assert.match(
      page,
      new RegExp(
        `<a class="btn btn--primary hero-start" href="${start}" data-continue>Начать`,
        'u',
      ),
    );
    assert.deepEqual(
      [...text.matchAll(/<section class="([\w-]+)"/gu)].map(([, name]) => name),
      sections,
    );
    assert.match(page, new RegExp(`<body[^>]* data-course="${part}"`, 'u'));
  });

  await test(`${part}: the line about the preparation stands on the pages of the stages only`, () => {
    const lines = text.match(/<p class="head__first">[\s\S]*?<\/p>/gu) ?? [];
    if (part === 'preparation') assert.deepEqual(lines, []);
    else {
      assert.equal(lines.length, 1);
      assert.match(
        lines.join(''),
        /<a href="preparation\.html">Впервые\sздесь\?\sСначала\sподготовка:\s4\sурока\s→<\/a>/u,
      );
    }
  });

  await test(`${part}: no films, no levels and no rule of another page`, () => {
    assert.doesNotMatch(text, /<video|data-film|lesson-video|map-howto|Карта курса/u);
    assert.doesNotMatch(text, /maturity-map\.html|acceptance-rule|Для кого|Перед этим/u);
  });
}
