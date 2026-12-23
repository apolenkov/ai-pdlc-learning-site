import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { nextStep } from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS } from '../../docs/pages/sdlc-development/route-strip/steps.ts';
import { guideContent } from '../guides/guide-content.ts';
import { testingLessonSabotageCases } from './lesson-testing-cases.ts';
import { checkLessonParts, fullRevision, revisitCondition } from './lesson-testing-contract.ts';
import * as lessonTest from './lesson-test-support.ts';

const TESTING = 'testing';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonTest.lessonDictionaries('guides/t1-testing.html');

await test('the testing lesson is one unnumbered route step in Testing and release after the development workshop', () => {
  lessonTest.assertLessonRouteNumbers(
    routeNumbers,
    'existing step numbers stay intact; the testing lesson has no number and follows the workshop',
  );
  assert.equal(
    courseNames.route.find((step) => step.id === TESTING)?.group,
    'check',
    'the testing lesson belongs to the new route group',
  );
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[TESTING].file, 't1-testing.html');
  assert.equal(nextStep(STEPS, TESTING)?.id, 'release');
  assert.equal(nextStep(STEPS, 'delivery')?.id, TESTING);
  const testing = lessonTest.lessonSteps.find((step) => step.id === TESTING);
  assert.ok(testing);
  assert.equal(testing.number, '');
  assert.equal(testing.group, 'check');
  assert.equal(testing.title, 'Тестирование и доказательства');
});

await test('English and Hebrew examples and templates keep row counts, the full revision and the code error heading', async () => {
  const html = await lessonTest.renderLessonGuide(TESTING);
  const english = await lessonTest.renderEnglishLesson(TESTING);
  const ru = lessonTest.fullPreBlocks(html);
  for (const locale of ['en', 'he'] as const) {
    const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
    if (locale === 'en') assert.doesNotMatch(localized, /[«»]/u, 'English uses curly quotes');
    else
      assert.doesNotMatch(localized, /בדיקת (?:ה)?הרס/u, 'Hebrew drops the old sabotage wording');
    const blocks = lessonTest.fullPreBlocks(localized);
    for (const [index, block] of blocks.entries()) {
      assert.equal(
        block.split('\n').filter((line) => line.startsWith('|')).length,
        ru[index]!.split('\n').filter((line) => line.startsWith('|')).length,
        `${locale}: table rows of block ${index}`,
      );
      assert.ok(
        block.includes(locale === 'en' ? '## Intentional code error' : '## טעות מכוונת בקוד'),
        `${locale}: block ${index} names the intentional code error`,
      );
    }
    assert.ok(blocks[0]!.includes(fullRevision), `${locale}: example keeps the full revision`);
    assert.ok(
      blocks[0]!.includes(locale === 'en' ? '40 characters' : '40 תווים'),
      `${locale}: example states the full SHA format`,
    );
  }
  assert.ok(ru[0]!.includes(revisitCondition));
  assert.ok(ru[1]!.includes(revisitCondition));
});

await test('Hebrew diagram labels keep Hebrew first, the right heading order and no doubled preposition in the catalogs', async () => {
  const english = await lessonTest.renderEnglishLesson(TESTING);
  const localized = lessonTest.translateLessonHtml(english, 'he', dictionaries);
  const figure = lessonTest.hebrewLessonFigure(localized);
  lessonTest.assertHebrewFigureLabels(figure);
  const titles = [
    ...figure.matchAll(/<text class="course-figure__title"[^>]*>([\s\S]*?)<\/text>/gu),
  ].map(([, label]) => label!.trim());
  const resultIndex = titles.indexOf('תוצאה');
  assert.ok(resultIndex >= 0, 'Hebrew expected-result heading starts with the noun');
  assert.equal(titles[resultIndex + 1], 'צפויה', 'Hebrew heading reads תוצאה צפויה');
  assert.ok(figure.includes('10,000'), 'Hebrew figure keeps the first number readable');
  assert.ok(
    figure.includes('ו־100,000,000 ₽'),
    'Hebrew figure joins the conjunction to the second number',
  );
  assert.ok(
    figure.includes('גיבוב SHA מלא'),
    'Hebrew figure writes full hash instead of a short hash',
  );
  assert.ok(
    localized.includes('ב\u2011verification.md'),
    'the Hebrew preposition stays attached to verification.md with a non-breaking hyphen',
  );
  assert.ok(
    !Object.values(dictionaries.he).some((value) => value.includes('ב-verification.md')),
    'the Hebrew preposition stays attached to the file name with a non-breaking hyphen',
  );
  assert.ok(
    !Object.values(dictionaries.he).some((value) => /השחזת/u.test(value)),
    'Hebrew uses שחזור for restoration, not the sharpening homonym',
  );
  for (const value of Object.values(dictionaries.he))
    assert.doesNotMatch(value, /ב־\s+ב-/u, 'no doubled Hebrew preposition before a link');
});

await test('the stage 05 maturity map points Practice to the new lesson and the first page has two unique links', async () => {
  const page = lessonTest.lessonMaturityPage('testing-maturity-map.html');
  assert.match(
    page,
    /<a href="\.\/guides\/t1-testing\.html">Практика: тестирование и доказательства →<\/a>/u,
  );
  assert.doesNotMatch(page, /guides\/d1-delivery\.html|Своего урока у этапа пока нет/u);
  assert.equal(
    lessonTest.russianLessonText('Practice: testing and evidence →', 'shared'),
    'Практика: тестирование и доказательства →',
  );
  assert.ok(
    lessonTest.hasHebrewLessonTranslation(
      'Practice: testing and evidence →',
      'testing-maturity-map.html',
    ),
  );
  const stage05 = await lessonTest.homeStage(4);
  const links = lessonTest.homeStageLinks(stage05);
  assert.deepEqual(links, [
    ['./testing-maturity-map.html', 'Карта зрелости'],
    ['./guides/t1-testing.html', 'Урок →'],
  ]);
});

await test('delivery lesson footer and strip lead to the testing lesson', async () => {
  const deliveryStrip = lessonTest.lessonStrip('delivery');
  assert.match(
    deliveryStrip,
    /course-route__edge--next" href="t1-testing\.html"/u,
    'the delivery practicum leads on to the testing lesson',
  );
  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await lessonTest.renderLessonGuide('delivery', footer);
  assert.equal(footer.nextHref, 't1-testing.html');
  assert.match(
    footer.nextText.replaceAll('\u00a0', ' '),
    /^Проверка и выпуск · Тестирование и доказательства →$/u,
  );
});

await test('sabotage catches a lost part, missing self-check evidence and a template that overwrites the file', () => {
  lessonTest.assertSabotageRejected(
    guideContent.stages[TESTING],
    testingLessonSabotageCases(),
    checkLessonParts,
  );
});
