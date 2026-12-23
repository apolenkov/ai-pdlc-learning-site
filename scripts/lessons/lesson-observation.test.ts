import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { guideContent } from '../guides/guide-content.ts';
import {
  checkLessonParts,
  exampleSeparation,
  personalData,
  taskData,
  templateSeparation,
} from './lesson-observation-contract.ts';
import { observationSabotageCases } from './lesson-observation-sabotage.ts';
import * as lessonTest from './lesson-test-support.ts';

const OBSERVATION = 'observation';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonTest.lessonDictionaries('guides/o1-observation.html');
const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry: unknown) => typeof entry === 'string');

/** The field names of release.md, as the template of the release lesson writes them. */
const releaseFields = {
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
  ],
};
const releaseDecisions = {
  ru: 'Решение: <продолжить выпуск | остановить и вернуться>.',
  en: 'Decision: <continue the release | stop and go back>.',
  he: 'החלטה: <להמשיך בשחרור | לעצור ולחזור>.',
};

/** The second pre block of the release lesson page is the release.md template. */
const assertReleaseTemplate = (html: string, locale: 'ru' | 'en' | 'he'): void => {
  const lines = lessonTest.fullPreBlocks(html)[1]?.split('\n') ?? [];
  for (const field of releaseFields[locale])
    assert.ok(
      lines.some((line) => line.startsWith(`${field}:`)),
      `${locale}: ${field}`,
    );
  assert.ok(
    lines.includes(releaseDecisions[locale]),
    `${locale}: the template offers both decisions`,
  );
};

const assertNames = (text: string, parts: readonly string[]): void => {
  for (const part of ['release.md', ...parts]) assert.ok(text.includes(part), part);
};

await test('the observation lesson is the last unnumbered route step in Testing and release after the release lesson', () => {
  lessonTest.assertLessonRouteNumbers(
    routeNumbers,
    'existing step numbers stay intact; the observation lesson follows the release lesson',
  );
  assert.equal(courseNames.route.find((step) => step.id === OBSERVATION)?.group, 'check');
  assert.equal(courseNames.route.find((step) => step.id === OBSERVATION)?.code, 'Н1');
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[OBSERVATION].file, 'o1-observation.html');
  assert.equal(lessonTest.nextLessonId(OBSERVATION), undefined);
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

await test('the release.md template keeps the fields, and the observation prerequisite names that lesson and both decisions in three languages', async () => {
  const prerequisite = guideContent.prerequisites[OBSERVATION][0]!;
  const action = guideContent.stages[OBSERVATION].steps[0]!.actions[0]!;
  assert.ok(action.includes('продолжить выпуск') && action.includes('остановить и вернуться'));
  const releaseDictionaries = lessonTest.lessonDictionaries('guides/r1-release.html');
  const releaseEnglish = await lessonTest.renderEnglishLesson('release');
  const releaseHtml = {
    ru: await lessonTest.renderLessonGuide('release'),
    en: lessonTest.translateLessonHtml(releaseEnglish, 'en', releaseDictionaries),
    he: lessonTest.translateLessonHtml(releaseEnglish, 'he', releaseDictionaries),
  };
  assertReleaseTemplate(releaseHtml.ru, 'ru');
  assertReleaseTemplate(releaseHtml.en, 'en');
  assertReleaseTemplate(releaseHtml.he, 'he');
  const english = (await lessonTest.englishGuideContent()).prerequisites[OBSERVATION][0]!;
  assert.equal(lessonTest.russianLessonText(english, 'guides-preparation'), prerequisite);
  const hebrew = lessonTest.findLessonTranslation(english, dictionaries.he) ?? '';
  assertNames(prerequisite, ['«Решение о выпуске»', 'продолжить выпуск', 'остановить и вернуться']);
  assertNames(english, ['“Release decision”', 'continue the release', 'stop and go back']);
  assertNames(hebrew, ['״החלטת שחרור״', 'להמשיך בשחרור', 'לעצור ולחזור']);
});

await test('the observation figure, personal-data rule and record basis stay in their one place', () => {
  const guide = guideContent.stages[OBSERVATION];
  const figure = guide.steps[0]!.figure?.html ?? '';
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

await test('English and Hebrew examples and templates keep the task data, the Change name and the result file', async () => {
  const html = await lessonTest.renderLessonGuide(OBSERVATION);
  const english = await lessonTest.renderEnglishLesson(OBSERVATION);
  const ru = lessonTest.fullPreBlocks(html);
  for (const source of Object.keys(dictionaries.ru))
    assert.doesNotMatch(source, /[«»]/u, `English text has Russian quotes: ${source}`);
  assert.ok(ru[0]!.includes(exampleSeparation));
  assert.ok(ru[1]!.includes(templateSeparation));
  assert.ok(ru[1]!.includes(taskData));
  for (const locale of ['en', 'he'] as const) {
    const blocks = lessonTest.fullPreBlocks(
      lessonTest.translateLessonHtml(english, locale, dictionaries),
    );
    for (const [index, block] of blocks.entries()) {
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
    ['./guides/o1-observation.html', 'Урок →'],
    ['./observation-maturity-map.html', 'Карта зрелости'],
  ]);
});

await test('release lesson strip next edge leads to the observation lesson', () => {
  const releaseStrip = lessonTest.lessonStrip('release');
  assert.match(releaseStrip, /course-route__edge--next" href="o1-observation\.html"/u);
});

await test('sabotage catches a lost part, missing self-check evidence and a template that contains the task answer', () => {
  lessonTest.assertSabotageRejected(
    guideContent.stages[OBSERVATION],
    observationSabotageCases(),
    checkLessonParts,
  );
});
