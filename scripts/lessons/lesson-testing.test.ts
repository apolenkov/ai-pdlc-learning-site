import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { nextStep } from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS } from '../../docs/pages/sdlc-development/route-strip/steps.ts';
import { guideContent } from '../guides/guide-content.ts';
import {
  checkLessonParts,
  exampleQuestion,
  fullRevision,
  revisitCondition,
  taskQuestion,
  verificationFile,
} from './lesson-testing-contract.ts';
import { assertPreBlockLineStructure, assertReadingBudget } from './lesson-contract-common.ts';
import { testingLessonSabotageCases } from './lesson-testing-cases.ts';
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

await test('the lesson has exactly five parts: goal, example, task, self-check, student result', async () => {
  const guide = guideContent.stages[TESTING];
  checkLessonParts(guide);
  const html = await lessonTest.renderLessonGuide(TESTING);
  assert.match(
    html,
    /<header class="hero"><h1>Проверка и выпуск\s+· Тестирование и доказательства<\/h1>/u,
  );
  lessonTest.assertRenderedLessonPage(html, verificationFile);
  assertReadingBudget(html);
  const figure = guide.steps[0]!.figure?.html ?? '';
  assert.doesNotMatch(figure, /<script\b/iu);
});

await test('the five parts are present in Russian, English and Hebrew; the unnumbered lesson is labelled by the Testing and release group', async () => {
  const html = await lessonTest.renderLessonGuide(TESTING);
  const english = await lessonTest.renderEnglishLesson(TESTING);
  assert.equal(
    await lessonTest.englishRouteLabel(TESTING),
    'Testing and release · Testing and evidence',
  );
  assert.equal(
    lessonTest
      .findLessonTranslation('Testing and release · Testing and evidence', dictionaries.ru)
      ?.replaceAll('\u00a0', ' '),
    'Проверка и выпуск · Тестирование и доказательства',
  );
  assert.equal(
    lessonTest.findLessonTranslation('Testing and release · Testing and evidence', dictionaries.he),
    'בדיקות ושחרור · בדיקות והוכחות',
  );
  const expectedHeadings = {
    ru: /Проверка и выпуск\s+· Тестирование и доказательства/u,
    en: /Testing and release\s+· Testing and evidence/u,
    he: /בדיקות ושחרור\s+· בדיקות והוכחות/u,
  } as const;
  lessonTest.assertLessonHeading(html, expectedHeadings.ru, 'ru heading');
  for (const locale of ['en', 'he'] as const) {
    const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
    lessonTest.assertLessonHeading(localized, expectedHeadings[locale], `${locale}: heading`);
    lessonTest.assertLocalizedLessonFrame(localized, locale, verificationFile);
    const text = localized.replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ').replace(/<[^>]+>/gu, ' ');
    assert.doesNotMatch(text, /[\u0400-\u04ff]/u, `${locale}: untranslated Russian text`);
  }
});

await test('English and Hebrew examples and templates keep the Russian line breaks and task question', async () => {
  const html = await lessonTest.renderLessonGuide(TESTING);
  const english = await lessonTest.renderEnglishLesson(TESTING);
  const ru = lessonTest.fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  for (const locale of ['en', 'he'] as const) {
    const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
    if (locale === 'en') assert.doesNotMatch(localized, /[«»]/u, 'English uses curly quotes');
    else
      assert.doesNotMatch(localized, /בדיקת (?:ה)?הרס/u, 'Hebrew drops the old sabotage wording');
    const blocks = lessonTest.fullPreBlocks(localized);
    assertPreBlockLineStructure(ru, blocks, locale);
    for (const [index, block] of blocks.entries()) {
      const markers =
        locale === 'en'
          ? [
              'Example question: which checks prove the amount boundaries',
              'Task question: what happens to the results',
            ]
          : ['שאלת הדוגמה: אילו בדיקות מוכיחות', 'שאלת המשימה: מה קורה לתוצאות'];
      assert.ok(
        block.includes(markers[index]!),
        `${locale}: block ${index} keeps its own question`,
      );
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
  assert.ok(ru[0]!.includes(exampleQuestion));
  assert.ok(ru[1]!.includes(taskQuestion));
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

await test('route strip, back/next navigation and next-step use the lesson from data', async () => {
  const strip = lessonTest.lessonStrip(TESTING);
  assert.match(strip, /course-route__edge--prev" href="d1-delivery\.html"/u);
  assert.match(
    strip,
    /course-route__edge--next" href="r1-release\.html"/u,
    'the testing lesson leads on to the release decision lesson',
  );
  assert.match(strip, /course-route__dot" href="t1-testing\.html"[^>]*aria-current="step"/u);
  assert.match(strip, /data-route-id="testing"/u);
  const testingDot = strip.match(/<li data-route-id="testing"[\s\S]*?<\/li>/u)?.[0];
  assert.ok(testingDot, 'testing dot is in the strip');
  assert.match(testingDot, /course-route__prep/u, 'own icon instead of a number');
  assert.doesNotMatch(testingDot, /course-route__number/u);
  assert.match(strip, /Проверка и выпуск\s+· Тестирование и доказательства/u);

  const deliveryStrip = lessonTest.lessonStrip('delivery');
  assert.match(deliveryStrip, /course-route__edge--next" href="t1-testing\.html"/u);
  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await lessonTest.renderLessonGuide('delivery', footer);
  assert.equal(footer.nextHref, 't1-testing.html');
  assert.match(
    footer.nextText.replaceAll('\u00a0', ' '),
    /^Проверка и выпуск · Тестирование и доказательства →$/u,
  );
  const testingFooter = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await lessonTest.renderLessonGuide(TESTING, testingFooter);
  assert.equal(testingFooter.nextHref, 'r1-release.html');
  assert.match(
    testingFooter.nextText.replaceAll('\u00a0', ' '),
    /^Проверка и выпуск · Решение о выпуске →$/u,
  );
});

await test('sabotage catches a lost part, missing self-check evidence and a template that overwrites the file', () => {
  lessonTest.assertSabotageRejected(
    guideContent.stages[TESTING],
    testingLessonSabotageCases(),
    checkLessonParts,
  );
});
