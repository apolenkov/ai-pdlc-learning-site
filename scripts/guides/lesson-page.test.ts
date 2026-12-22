import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

import { ROUTE_RESERVE_SCRIPT } from '../../docs/pages/sdlc-development/route-strip/reserve.ts';
import { stepAnchor } from '../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { withoutTags } from '../lib/html-text.ts';
import { planLearningSite } from '../site/build/build-learning-pages.ts';
import { guideContent } from './guide-content.ts';
import { fillLessonPage, lessonIdOf, placeLessonRoute } from './lesson-page.ts';

const LOCALES = ['ru', 'en', 'he'] as const;
const LESSON_SCRIPT_BUDGET = 250_000;

const site = new Map(
  (await planLearningSite()).flatMap((entry) =>
    'content' in entry ? [[entry.path, entry.content] as const] : [],
  ),
);
const lessons = [...site].flatMap(([path, html]) => {
  const locale = LOCALES.find((code) => path.startsWith(`${code}/guides/`));
  const id = locale && path.endsWith('.html') ? lessonIdOf(html) : null;
  return locale && id ? [{ path, html, locale, id, guide: guideContent.stages[id] }] : [];
});

const between = (html: string, start: string, end: string): string => {
  const at = html.indexOf(start);
  return at < 0 ? '' : html.slice(at, html.indexOf(end, at));
};
const text = (html: string): string => withoutTags(html, ' ').trim();

await test('every lesson of the common renderer is built in three languages', () => {
  assert.equal(lessons.length, 19 * LOCALES.length);
});

await test('the HTML of a lesson holds its header, every step and the whole self-check', () => {
  for (const { path, html, guide } of lessons) {
    assert.ok(text(between(html, '<p class="hero-summary">', '</p>')), `${path}: summary`);
    assert.ok(
      text(between(html, '<aside class="proof">', '</aside>')).length > 30,
      `${path}: result`,
    );
    assert.match(html, /<a class="btn btn--primary" href="#work-steps">/u, path);
    guide.steps.forEach((step, index) => {
      const block = between(html, `<li id="${stepAnchor(step, index)}">`, '</li>');
      assert.ok(text(block).length > 20, `${path}: step ${index + 1} has its text`);
    });
    const check = between(html, 'id="lesson-check"', '</ul>');
    assert.equal(check.match(/<li\b/gu)?.length, guide.check.length, `${path}: self-check`);
    assert.match(html, /<a id="next-stage" href="[^"]+">[^<]+<\/a>/u, path);
    assert.doesNotMatch(html, /guide-supplement|guide-stages/u, path);
  }
});

await test('a flag in a prompt never wraps between its dashes, in a translation too', () => {
  for (const locale of LOCALES) {
    const prompts = lessons
      .filter((lesson) => lesson.locale === locale)
      .flatMap(({ html }) => [
        ...html.matchAll(
          /<(code|pre)\b[^>]*\bdata-i18n-(?:inline|pre)="prompt"[^>]*>([^]*?)<\/\1>/gu,
        ),
      ])
      .map(([, , body]) => body!);
    assert.ok(
      prompts.some((body) => body.includes('<span class="nobr-flag">--')),
      `${locale}: a prompt with a flag`,
    );
    for (const body of prompts)
      assert.doesNotMatch(
        body.replace(/<span class="nobr-flag">[^<]*<\/span>/gu, ''),
        /(?<![\w-])--[a-z]/iu,
        locale,
      );
  }
});

await test('a lesson in English and Hebrew carries no untranslated heading', () => {
  for (const { path, html, locale } of lessons.filter((lesson) => lesson.locale !== 'ru'))
    for (const [heading] of html.matchAll(
      /<title>[^<]*|<h[12]\b[^>]*>[^<]*|<nav class="site-crumbs[^]*?<\/nav>/gu,
    ))
      assert.doesNotMatch(text(heading + '>'), /[а-яё]{3}/iu, `${path} (${locale})`);
});

await test('the crumbs and the route strip stand right under the menu, with their place reserved', () => {
  for (const { path, html, id } of lessons) {
    assert.match(
      html,
      /<\/a><nav class="site-topbar"[^>]*>[^]*?<\/nav><nav class="site-crumbs"[^]*?<\/nav><nav class="course-route is-live"[^]*?<\/nav><script>[^<]*--site-nav-reserve[^<]*<\/script><div class="shell"><header class="hero">/u,
      path,
    );
    assert.match(
      html,
      new RegExp(`<li data-route-id="${id}" class="course-route__step is-current`, 'u'),
      path,
    );
    assert.equal(html.match(/class="course-route[ "]/gu)?.length, 1, `${path}: one strip`);
  }
});

await test('a lesson loads its own scripts only and stays within the script budget', () => {
  assert.equal(
    [...site.keys()].some((path) => path.endsWith('guide-stages.js')),
    false,
  );
  for (const { path, html } of lessons) {
    const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gu)].map(([, src]) =>
      new URL(src!, `https://site.test/${path}`).pathname.slice(1),
    );
    const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([^]*?)<\/script>/gu)];
    const size =
      scripts.reduce((sum, name) => sum + Buffer.byteLength(site.get(name)!), 0) +
      inline.reduce((sum, [, code]) => sum + Buffer.byteLength(code!), 0);
    assert.ok(size <= LESSON_SCRIPT_BUDGET, `${path}: ${size} bytes of scripts`);
    const lesson = /([^/]+)\.html$/u.exec(path)![1]!;
    for (const name of scripts.filter((script) => script.includes('course-translations')))
      assert.ok(name.endsWith(`${lesson}.js`), `${path} loads ${name}`);
  }
});

await test('the dictionary of a lesson keeps what scripts still write and drops what the HTML has', () => {
  const dictionary = site.get('he/course-translations/guides/s4a-new.js')!;
  for (const label of ['Copied', 'Step 6a · Starting requirements for a new product'])
    assert.ok(dictionary.includes(`"${label}"`), label);
  assert.equal(dictionary.includes('"Final self-check"'), false);
  assert.equal(
    [...site.keys()].some((path) => path.startsWith('en/course-translations/')),
    false,
    'the English page is the source and carries no dictionary',
  );
});

await test('the reserve script gives the page the height of the menu and the strip', () => {
  const properties = new Map<string, string>();
  const classes: string[] = [];
  const document = {
    currentScript: { previousElementSibling: { offsetHeight: 54 } },
    querySelector: () => ({ offsetTop: 12, offsetHeight: 64 }),
    documentElement: {
      classList: { add: (name: string) => classes.push(name) },
      style: { setProperty: (name: string, value: string) => properties.set(name, value) },
    },
  };
  runInContext(ROUTE_RESERVE_SCRIPT, createContext({ document }));
  assert.deepEqual(classes, ['has-course-route']);
  assert.deepEqual(Object.fromEntries(properties), {
    '--route-origin-top': '76px',
    '--route-top': '76px',
    '--route-height': '54px',
    '--route-sticky-height': '130px',
    '--site-nav-reserve': '154px',
  });
});

await test('a shell without a place for the lesson stops the build, and other pages stay as they are', () => {
  assert.throws(
    () => fillLessonPage('<body data-stage="1"><h1>x</h1></body>'),
    /Lesson shell has no/u,
  );
  for (const page of ['<body data-stage="metarepo"></body>', '<body class="route-page"></body>']) {
    assert.equal(fillLessonPage(page), page);
    assert.equal(placeLessonRoute(page), page);
  }
});
