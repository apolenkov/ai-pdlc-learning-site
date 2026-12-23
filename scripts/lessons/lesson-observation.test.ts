import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { nextStep } from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS } from '../../docs/pages/sdlc-development/route-strip/steps.ts';
import { guideContent } from '../guides/guide-content.ts';
import {
  checkLessonParts,
  exampleQuestion,
  exampleSeparation,
  observationFile,
  personalData,
  taskData,
  taskQuestion,
  templateSeparation,
} from './lesson-observation-contract.ts';
import { observationSabotageCases } from './lesson-observation-sabotage.ts';
import { assertPreBlockLineStructure, assertReadingBudget } from './lesson-contract-common.ts';
import * as lessonTest from './lesson-test-support.ts';

const OBSERVATION = 'observation';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonTest.lessonDictionaries('guides/o1-observation.html');
const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry: unknown) => typeof entry === 'string');

await test('the observation lesson is the last unnumbered route step in Testing and release after the release lesson', () => {
  lessonTest.assertLessonRouteNumbers(
    routeNumbers,
    'existing step numbers stay intact; the observation lesson follows the release lesson',
  );
  assert.equal(courseNames.route.find((step) => step.id === OBSERVATION)?.group, 'check');
  assert.equal(courseNames.route.find((step) => step.id === OBSERVATION)?.code, 'Н1');
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[OBSERVATION]?.file, 'o1-observation.html');
  assert.equal(nextStep(STEPS, OBSERVATION), undefined);
  const observation = lessonTest.lessonSteps.find((step) => step.id === OBSERVATION);
  assert.ok(observation);
  assert.equal(observation.number, '');
  assert.equal(observation.group, 'check');
  assert.equal(observation.title, 'Наблюдение за результатом');
  assert.equal(
    lessonTest.lessonSteps.find((step) => step.id === 'release')?.href,
    'r1-release.html',
  );
  assert.equal(
    lessonTest.lessonSteps.filter((step) => step.group === 'check').at(-1)?.id,
    OBSERVATION,
  );
});

await test('lesson 07 references lesson 06 release.md fields and decision wording in three languages', async () => {
  const prerequisite = guideContent.prerequisites[OBSERVATION][0]!;
  const action = guideContent.stages[OBSERVATION].steps[0]!.actions[0]!;
  assert.ok(action.includes('продолжить выпуск') && action.includes('остановить и вернуться'));
  const fields = {
    ru: [
      'Основание решения',
      'Версия',
      'Коммит',
      'Среда',
      'До выпуска',
      'После выпуска',
      'Черновик записи',
      'Решение принял',
      'Условие возврата',
      'Способ вернуться проверен до выпуска',
      'Решение: продолжить выпуск или остановить и вернуться',
    ],
    en: [
      'Decision basis',
      'Version',
      'Commit',
      'Environment',
      'Before release',
      'After release',
      'Record draft',
      'Decision made by',
      'Return condition',
      'Way back tested before release',
      'Decision: continue the release or stop and go back',
    ],
    he: [
      'בסיס ההחלטה',
      'גרסה',
      'קומיט',
      'סביבה',
      'לפני השחרור',
      'אחרי השחרור',
      'טיוטת הרשומה',
      'ההחלטה התקבלה על ידי',
      'תנאי החזרה',
      'הדרך חזרה נבדקה לפני השחרור',
      'החלטה: להמשיך בשחרור או לעצור ולחזור',
    ],
  };
  for (const field of fields.ru) assert.ok(prerequisite.includes(field), field);
  const english = (await lessonTest.englishGuideContent()).prerequisites[OBSERVATION][0]!;
  assert.equal(lessonTest.russianLessonText(english, 'guides-preparation'), prerequisite);
  for (const field of fields.en) assert.ok(english.includes(field), field);
  const hebrew = lessonTest.findLessonTranslation(english, dictionaries.he) ?? '';
  for (const field of fields.he) assert.ok(hebrew.includes(field), field);
});

await test('the lesson has exactly five parts: goal, example, task, self-check, student result', async () => {
  const guide = guideContent.stages[OBSERVATION];
  checkLessonParts(guide);
  const html = await lessonTest.renderLessonGuide(OBSERVATION);
  assert.match(
    html,
    /<header class="hero"><h1>Проверка и выпуск\s+· Наблюдение за результатом<\/h1>/u,
  );
  lessonTest.assertRenderedLessonPage(html, observationFile);
  assertReadingBudget(html);
  const figure = guide.steps[0]!.figure?.html ?? '';
  assert.doesNotMatch(figure, /<script\b/iu);
  assert.match(
    figure,
    /<title[^>]*>Пример: от замысла к наблюдению и решению<\/title>/u,
    'figure title starts with Example',
  );
  const figureTitles = [
    ...figure.matchAll(/<text class="course-figure__title"[^>]*>([^<]+)<\/text>/gu),
  ].map((match) => match[1]);
  assert.deepEqual(
    figureTitles,
    ['Замысел', 'Мера', 'Данные', 'Что увидели', 'Решение'],
    'the figure follows the real order: intent, measure, data, observation, decision',
  );
  assert.match(figure, /<figcaption>Пример: от замысла к наблюдению и решению\.<\/figcaption>/u);
  const guideJson = JSON.stringify(guide);
  assert.equal(
    guideJson.split('Персональные данные клиентов в наблюдение не собирают').length - 1,
    1,
    'personal data are mentioned in one phrase',
  );
  assert.equal(guideJson.split(personalData).length - 1, 1);
  assert.equal(guideJson.includes('Вывод не подсказан'), true);
  assert.equal(
    guideJson.split('Основание записи:').length - 1,
    2,
    'the basis is in example and template only',
  );
});

await test('the five parts are present in Russian, English and Hebrew; the unnumbered lesson is labelled by the Testing and release group', async () => {
  const html = await lessonTest.renderLessonGuide(OBSERVATION);
  const english = await lessonTest.renderEnglishLesson(OBSERVATION);
  assert.equal(
    await lessonTest.englishRouteLabel(OBSERVATION),
    'Testing and release · Observing the outcome',
  );
  assert.equal(
    lessonTest
      .findLessonTranslation('Testing and release · Observing the outcome', dictionaries.ru)
      ?.replaceAll('\u00a0', ' '),
    'Проверка и выпуск · Наблюдение за результатом',
  );
  assert.equal(
    lessonTest.findLessonTranslation(
      'Testing and release · Observing the outcome',
      dictionaries.he,
    ),
    'בדיקות ושחרור · ניטור התוצאה',
  );
  const expectedHeadings = {
    ru: /Проверка и выпуск\s+· Наблюдение за результатом/u,
    en: /Testing and release\s+· Observing the outcome/u,
    he: /בדיקות ושחרור\s+· ניטור התוצאה/u,
  } as const;
  lessonTest.assertLessonHeading(html, expectedHeadings.ru, 'ru heading');
  for (const locale of ['en', 'he'] as const) {
    const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
    lessonTest.assertLessonHeading(localized, expectedHeadings[locale], `${locale}: heading`);
    lessonTest.assertLocalizedLessonFrame(localized, locale, observationFile);
    const text = localized.replace(/<[^>]+>/gu, ' ');
    assert.doesNotMatch(text, /[\u0400-\u04ff]/u, `${locale}: untranslated Russian text`);
  }
  for (const source of Object.keys(dictionaries.ru))
    assert.doesNotMatch(source, /[«»]/u, `English text has Russian quotes: ${source}`);
});

await test('English and Hebrew examples and templates keep the line structure, task data and task question', async () => {
  const html = await lessonTest.renderLessonGuide(OBSERVATION);
  const english = await lessonTest.renderEnglishLesson(OBSERVATION);
  const ru = lessonTest.fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  assert.ok(ru[0]!.includes(exampleQuestion));
  assert.ok(ru[1]!.includes(taskQuestion));
  assert.ok(ru[0]!.includes(exampleSeparation));
  assert.ok(ru[1]!.includes(templateSeparation));
  assert.ok(ru[1]!.includes(taskData));
  for (const locale of ['en', 'he'] as const) {
    const blocks = lessonTest.fullPreBlocks(
      lessonTest.translateLessonHtml(english, locale, dictionaries),
    );
    assertPreBlockLineStructure(ru, blocks, locale);
    for (const [index, block] of blocks.entries()) {
      const marker =
        locale === 'en'
          ? index === 0
            ? 'Example question:'
            : 'Task question:'
          : index === 0
            ? 'שאלת הדוגמה:'
            : 'שאלת המשימה:';
      assert.ok(block.includes(marker), `${locale}: block ${index} keeps its own question`);
      assert.ok(
        block.includes('limit-credit-amount'),
        `${locale}: block ${index} keeps the change name`,
      );
      assert.ok(
        block.includes('observation.md'),
        `${locale}: block ${index} keeps the result file`,
      );
    }
    assert.ok(
      blocks[1]!.includes(locale === 'en' ? '5 of 240' : '5 מתוך 240'),
      `${locale}: task data`,
    );
    assert.ok(
      blocks[1]!.includes(locale === 'en' ? '10 000 ₽' : '10,000 ₽'),
      `${locale}: task data keeps the amount`,
    );
  }
});

await test('Hebrew diagram labels keep Hebrew first and no doubled preposition in the catalogs', async () => {
  const english = await lessonTest.renderEnglishLesson(OBSERVATION);
  const localized = lessonTest.translateLessonHtml(english, 'he', dictionaries);
  const figure = lessonTest.hebrewLessonFigure(localized);
  lessonTest.assertHebrewFigureLabels(figure, (text) => {
    assert.doesNotMatch(text, /\d \d{3}/u, `Hebrew figure number is split by a space: ${text}`);
  });
  for (const value of Object.values(dictionaries.he))
    assert.doesNotMatch(value, /ב־\s+ב-/u, 'no doubled Hebrew preposition before a link');
  for (const part of ['01', '02', '03']) {
    const catalog: unknown = JSON.parse(
      readFileSync(`data/i18n/he/guides-o1-observation-${part}.json`, 'utf8'),
    );
    assert.ok(isStringRecord(catalog), `Hebrew catalog ${part} is a record of strings`);
    for (const [source, value] of Object.entries(catalog)) {
      assert.doesNotMatch(
        value,
        /(?:^|[\s>])[בל]["״]?[־-]?\s+(?=[A-Za-z<])/u,
        `Hebrew preposition is detached from its word: ${source}`,
      );
      assert.doesNotMatch(value, /\d \d{3}/u, `Hebrew number is split by a space: ${source}`);
    }
  }
});

await test('the stage 07 maturity map points Practice to the new lesson and the first page has two unique links', async () => {
  const page = lessonTest.lessonMaturityPage('observation-maturity-map.html');
  assert.match(
    page,
    /<a href="\.\/guides\/o1-observation\.html">Практика: наблюдение за результатом →<\/a>/u,
  );
  assert.doesNotMatch(
    page,
    /stage-maturity__note|guides\/(?:s3-openspec|d1-delivery|p4-metarepository)\.html/u,
  );
  assert.equal(
    lessonTest.russianLessonText('Practice: observing the outcome →', 'shared'),
    'Практика: наблюдение за результатом →',
  );
  assert.ok(
    lessonTest.hasHebrewLessonTranslation(
      'Practice: observing the outcome →',
      'observation-maturity-map.html',
    ),
  );
  const stage07 = await lessonTest.homeStage(6);
  assert.doesNotMatch(stage07, /route-stage--pending/u);
  const links = lessonTest.homeStageLinks(stage07);
  assert.deepEqual(links, [
    ['./observation-maturity-map.html', 'Карта зрелости'],
    ['./guides/o1-observation.html', 'Урок →'],
  ]);
});

await test('route strip, back/next navigation and next-step use the lesson from data', async () => {
  const strip = lessonTest.lessonStrip(OBSERVATION);
  assert.match(strip, /course-route__edge--prev" href="r1-release\.html"/u);
  assert.match(
    strip,
    /class="course-route__edge course-route__edge--next" href="index\.html#course-map"/u,
    'the last lesson leads to the course map',
  );
  assert.match(strip, /course-route__dot" href="o1-observation\.html"[^>]*aria-current="step"/u);
  assert.match(strip, /data-route-id="observation"/u);
  const observationDot = strip.match(/<li data-route-id="observation"[\s\S]*?<\/li>/u)?.[0];
  assert.ok(observationDot, 'observation dot is in the strip');
  assert.match(observationDot, /course-route__prep/u, 'own icon instead of a number');
  assert.doesNotMatch(observationDot, /course-route__number/u);
  assert.match(strip, /Проверка и выпуск\s+· Наблюдение за результатом/u);

  const releaseStrip = lessonTest.lessonStrip('release');
  assert.match(releaseStrip, /course-route__edge--next" href="o1-observation\.html"/u);

  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await lessonTest.renderLessonGuide(OBSERVATION, footer);
  assert.equal(footer.nextHref, 'index.html#course-map');
  assert.equal(footer.nextText, 'Карта курса →');
  assert.ok(
    footer.extraLinks.some((link) =>
      link.includes('id="prev-stage" rel="prev" href="r1-release.html"'),
    ),
    'the previous link returns to the release lesson',
  );
});

await test('sabotage catches a lost part, missing self-check evidence and a template that contains the task answer', () => {
  lessonTest.assertSabotageRejected(
    guideContent.stages[OBSERVATION],
    observationSabotageCases(),
    checkLessonParts,
  );
});
