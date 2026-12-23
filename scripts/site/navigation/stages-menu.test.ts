import assert from 'node:assert/strict';
import { test } from 'node:test';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { withoutTags } from '../../lib/html-text.ts';
import { planLearningSite } from '../build/build-learning-pages.ts';
import { COURSE_STAGES, placeOfPage, PREPARATION } from './course-stages.ts';
import { PUBLIC_ROOT } from './navigation-html.ts';
import { renderPartSwitch, renderStagesMenu } from './stages-menu.ts';

const site = new Map(
  (await planLearningSite()).flatMap((entry): [string, string][] =>
    'content' in entry ? [[entry.path, entry.content]] : [],
  ),
);
const LOCALES = ['en', 'ru', 'he'];
const PAIR = COURSE_STAGES.flatMap(({ learning, levels }) => [learning, levels]);

const pageHtml = (path: string): string => {
  const html = site.get(path);
  assert.ok(html, `missing built page ${path}`);
  return html;
};
const hrefs = (html: string): string[] =>
  [...html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/gu)].map(([, href = '']) => href);
/** Addresses of the links of a page as paths of the site. */
const targets = (path: string, html: string): string[] =>
  hrefs(html).map((href) => new URL(href, `https://site.example/${path}`).pathname.slice(1));
const block = (html: string, pattern: RegExp, name: string): string => {
  const found = pattern.exec(html)?.[0];
  assert.ok(found, name);
  return found;
};
const STAGES_LIST = /<ul class="site-stages"[\s\S]*?<\/ul>/u;
const PART_SWITCH = /<nav class="part-switch[\s\S]*?<\/nav>/u;

await test('the course has seven stages in order and each names both of its pages', () => {
  assert.deepEqual(
    COURSE_STAGES.map(({ number }) => number),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.equal(new Set(PAIR).size, 14, 'no page serves two stages or two parts');
});

await test('both links of each stage lead to a page of the site in every language', () => {
  for (const locale of LOCALES)
    for (const page of [PREPARATION.learning, ...PAIR]) {
      const html = pageHtml(`${locale}/${page}`);
      assert.doesNotMatch(
        html,
        /http-equiv="refresh"/u,
        `${locale}/${page}: a page, not a redirect`,
      );
      assert.match(html, /<h1\b/u, `${locale}/${page}`);
    }
});

await test('the menu, the landing and the pages of the stages use one list of stages', () => {
  for (const locale of LOCALES) {
    const under = (pages: readonly string[]): string[] => pages.map((page) => `${locale}/${page}`);
    const home = `${locale}/index.html`;
    const landing = pageHtml(home);
    const list = block(landing, STAGES_LIST, `${home}: stages list`);
    assert.deepEqual(targets(home, list), under([PREPARATION.learning, ...PAIR]), home);
    const cards = [...landing.matchAll(/<p class="stage__links">[\s\S]*?<\/p>/gu)].map(
      ([card]) => card,
    );
    assert.deepEqual(
      cards.map((card) => targets(home, card)),
      COURSE_STAGES.map(({ learning, levels }) => under([learning, levels])),
      `${home}: stage cards`,
    );
    assert.equal(new Set(cards.map((card) => withoutTags(card))).size, 1, `${home}: same words`);
  }
});

await test('every page of a stage has one switch between its learning and maturity pages', () => {
  const pages = COURSE_STAGES.flatMap(({ learning, levels, lessons }) =>
    [...new Set([learning, levels, ...lessons])].map((page) => ({
      page,
      parts: [learning, levels],
      inside: page !== learning && page !== levels,
    })),
  );
  assert.equal(pages.length, 25);
  for (const locale of LOCALES)
    for (const { page, parts, inside } of pages) {
      const path = `${locale}/${page}`;
      const html = pageHtml(path);
      assert.equal(html.split('class="part-switch').length, 2, path);
      const links = block(html, PART_SWITCH, path);
      assert.deepEqual(
        targets(path, links),
        parts.map((part) => `${locale}/${part}`),
        path,
      );
      assert.equal(links.includes('part-switch--lesson'), inside, `${path}: hidden on a phone`);
      assert.equal(links.split(' aria-current="').length, 2, `${path}: one current part`);
    }
});

await test('pages outside the stages and the preparation have no switch', () => {
  assert.equal(renderPartSwitch(undefined), '');
  assert.equal(renderPartSwitch({ stage: 0, part: 'learning', mark: 'page' }), '');
  for (const page of ['index.html', 'roles.html', PREPARATION.learning, ...PREPARATION.lessons])
    assert.doesNotMatch(pageHtml(`en/${page}`), /class="part-switch/u, page);
});

await test('the menu counts the steps of each stage: 6a and 6b are one step', () => {
  const files = new Map(Object.entries(courseNames.guides).map(([id, { file }]) => [id, file]));
  const branches = new Set(courseNames.branches.map(({ id }) => `guides/${files.get(id) ?? ''}`));
  for (const { name, inside, lessons } of [PREPARATION, ...COURSE_STAGES]) {
    for (const lesson of lessons) assert.ok(site.has(`en/${lesson}`), `${name}: ${lesson}`);
    const steps = new Set(lessons.map((lesson) => (branches.has(lesson) ? 'branch' : lesson)));
    assert.equal(Number(/^(\d+) (?:lesson|step)s?$/u.exec(inside)?.[1]), steps.size, name);
  }
});

await test('the counts of the menu are written with the same digits in every language', () => {
  const expected = [PREPARATION, ...COURSE_STAGES].map(({ inside }) => inside.split(' ')[0]);
  for (const locale of LOCALES) {
    const list = block(pageHtml(`${locale}/glossary.html`), STAGES_LIST, `${locale}: stages list`);
    const counts = [...list.matchAll(/<\/b><span>([^<]+)<\/span>/gu)].map(
      ([, count = '']) => count,
    );
    assert.deepEqual(
      counts.map((count) => /^\d+(?=\s)/u.exec(count)?.[0]),
      expected,
      locale,
    );
  }
});

await test('the stages open as a plain list with a button, not as an application menu', () => {
  const html = renderStagesMenu({ stage: 3, part: 'levels', mark: 'page' });
  assert.match(html, /<button class="site-stages-open" type="button" popovertarget="site-stages"/u);
  assert.match(html, /<ul class="site-stages" id="site-stages" popover role="list"/u);
  assert.doesNotMatch(html, /role="(?:menu|menuitem|tablist|tab)"|<div\b/u);
  assert.equal(html.match(/is-current/gu)?.length, 1);
  assert.match(
    html,
    /id="menu-stage-3-levels" href="[^"]+" aria-current="page" aria-labelledby="menu-stage-3-levels menu-stage-3"/u,
  );
  assert.ok(hrefs(html).every((href) => href.startsWith(PUBLIC_ROOT)));
});

await test('the place of a page comes from the list of stages', () => {
  assert.deepEqual(placeOfPage('guides/s1-git.html'), {
    stage: 2,
    part: 'learning',
    mark: 'location',
  });
  assert.deepEqual(placeOfPage('release-maturity-map.html'), {
    stage: 6,
    part: 'levels',
    mark: 'page',
  });
  assert.deepEqual(placeOfPage('guides/p1-zachem.html'), {
    stage: 0,
    part: 'learning',
    mark: 'location',
  });
  assert.equal(placeOfPage('glossary.html'), undefined);
});
