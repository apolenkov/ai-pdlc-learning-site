import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import courseNames from '../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { renderStrip, STEPS } from '../docs/pages/sdlc-development/route-strip/strip.ts';
import { routeState } from '../docs/pages/sdlc-development/route-strip/model.ts';
import { routeStepLabelFor } from '../docs/pages/sdlc-development/route-strip/locale.ts';
import { findTranslation } from './i18n/core.ts';
import { loadEnglishDictionary } from './i18n/html.ts';
import { hebrewDictionary } from './i18n/hebrew/catalogs.ts';
import { renderStageMaturityPages } from './stage-maturity-pages.ts';
import { renderGuide } from './learner-guide-test-support.ts';
import { guideContent } from './guide-content.ts';
import { readPageSource } from './page-parts.ts';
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
import {
  assertClosedWorkedAnswer,
  assertPreBlockLineStructure,
  assertReadingBudget,
} from './lesson-contract-common.ts';
import {
  assertSabotageRejected,
  fullPreBlocks,
  lessonDictionaries,
  translateLessonHtml,
} from './lesson-test-support.ts';

const OBSERVATION = 'observation';
const observationCatalogs = [
  'practice-o1-observation-01',
  'practice-o1-observation-02',
  'practice-o1-observation-03',
] as const;
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonDictionaries('guides/o1-observation.html', observationCatalogs);
const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry: unknown) => typeof entry === 'string');

await test('the observation lesson is the last unnumbered route step in Testing and release after the release lesson', () => {
  assert.deepEqual(
    routeNumbers,
    [
      ['0', ''],
      ['0a', ''],
      ['sdd', ''],
      ['metarepo', ''],
      ['1', '1'],
      ['2', '2'],
      ['3', '3'],
      ['4-team', '4'],
      ['3-star', '5'],
      ['architecture', ''],
      ['delivery', '7'],
      ['testing', ''],
      ['release', ''],
      [OBSERVATION, ''],
      ['i1', '1'],
      ['i2', '2'],
      ['i3', '3'],
      ['i4', '4'],
    ],
    'existing step numbers stay intact; the observation lesson follows the release lesson',
  );
  assert.equal(
    Math.max(...courseNames.route.map((step) => Number.parseInt(step.number, 10) || 0)),
    7,
    'the course still has seven numbered steps',
  );
  assert.equal(courseNames.route.find((step) => step.id === OBSERVATION)?.group, 'check');
  assert.equal(courseNames.route.find((step) => step.id === OBSERVATION)?.code, 'Н1');
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[OBSERVATION]?.file, 'o1-observation.html');
  assert.equal(guideContent.stages[OBSERVATION]?.next, null);
  const observation = STEPS.find((step) => step.id === OBSERVATION);
  assert.ok(observation);
  assert.equal(observation.number, '');
  assert.equal(observation.group, 'check');
  assert.equal(observation.title, 'Наблюдение за результатом');
  assert.equal(STEPS.find((step) => step.id === 'release')?.href, 'r1-release.html');
  assert.equal(STEPS.filter((step) => step.group === 'check').at(-1)?.id, OBSERVATION);
});

await test('lesson 07 references lesson 06 release.md fields and decision wording in three languages', () => {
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
  const english = findTranslation(prerequisite, dictionaries.en) ?? '';
  for (const field of fields.en) assert.ok(english.includes(field), field);
  const hebrew = findTranslation(prerequisite, dictionaries.he) ?? '';
  for (const field of fields.he) assert.ok(hebrew.includes(field), field);
});

await test('the lesson has exactly five parts: goal, example, task, self-check, student result', async () => {
  const guide = guideContent.stages[OBSERVATION];
  checkLessonParts(guide);
  const html = await renderGuide(OBSERVATION);
  assert.match(
    html,
    /<header class="hero"><h1>Проверка и выпуск\s+· Наблюдение за результатом<\/h1>/u,
  );
  assert.equal((html.match(/<div class="step-example/gu) ?? []).length, 2);
  assert.match(html, /<ol class="step-actions">/u);
  assert.equal((html.match(/<figure class="course-figure /gu) ?? []).length, 1, 'one figure only');
  assert.match(html, /<figcaption>Пример:/u, 'the figure caption starts with Example');
  const check = html.match(/<section class="card"><h2 id="lesson-check">[\s\S]*?<\/section>/u)?.[0];
  assert.ok(check, 'the self-check section is rendered');
  assert.equal(
    (check.match(/<ul class="check">[\s\S]*?<\/ul>/u)?.[0]?.match(/<li>/gu) ?? []).length,
    5,
  );
  assertClosedWorkedAnswer(check);
  assert.ok(check.includes(observationFile), 'the student result names the concrete file');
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
  const html = await renderGuide(OBSERVATION);
  assert.equal(
    routeStepLabelFor({ number: '', group: 'check', title: 'Наблюдение за результатом' }, 'en'),
    'Testing and release · Observing the outcome',
  );
  assert.equal(
    findTranslation('Проверка и выпуск · Наблюдение за результатом', dictionaries.en),
    'Testing and release · Observing the outcome',
  );
  assert.equal(
    findTranslation('Проверка и выпуск · Наблюдение за результатом', dictionaries.he),
    'בדיקות ושחרור · ניטור התוצאה',
  );
  const expectedHeadings = {
    ru: /Проверка и выпуск\s+· Наблюдение за результатом/u,
    en: /Testing and release\s+· Observing the outcome/u,
    he: /בדיקות ושחרור\s+· ניטור התוצאה/u,
  } as const;
  assert.match(html.match(/<h1>[\s\S]*?<\/h1>/u)?.[0] ?? '', expectedHeadings.ru, 'ru heading');
  for (const locale of ['en', 'he'] as const) {
    const localized = translateLessonHtml(html, locale, dictionaries);
    assert.match(
      localized.match(/<h1>[\s\S]*?<\/h1>/u)?.[0] ?? '',
      expectedHeadings[locale],
      `${locale}: heading`,
    );
    assert.equal(
      (localized.match(/<div class="step-example/gu) ?? []).length,
      2,
      `${locale}: example`,
    );
    assert.match(localized, /<ol class="step-actions">/u, `${locale}: task`);
    assert.equal(
      (localized.match(/<ul class="check">[\s\S]*?<\/ul>/u)?.[0]?.match(/<li>/gu) ?? []).length,
      5,
      `${locale}: self-check`,
    );
    assert.match(
      localized,
      /<details class="beginner-extra beginner-extra--secondary check-answer">/u,
      `${locale}: worked answer`,
    );
    assert.ok(localized.includes(observationFile), `${locale}: student result file`);
    const text = localized.replace(/<[^>]+>/gu, ' ');
    assert.doesNotMatch(text, /[\u0400-\u04ff]/u, `${locale}: untranslated Russian text`);
  }
  const englishCatalogs = loadEnglishDictionary(observationCatalogs);
  for (const [source, target] of Object.entries(englishCatalogs)) {
    assert.doesNotMatch(target, /[«»]/u, `English catalog has Russian quotes: ${source}`);
  }
});

await test('English and Hebrew examples and templates keep the line structure, task data and task question', async () => {
  const html = await renderGuide(OBSERVATION);
  const ru = fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  assert.ok(ru[0]!.includes(exampleQuestion));
  assert.ok(ru[1]!.includes(taskQuestion));
  assert.ok(ru[0]!.includes(exampleSeparation));
  assert.ok(ru[1]!.includes(templateSeparation));
  assert.ok(ru[1]!.includes(taskData));
  for (const locale of ['en', 'he'] as const) {
    const blocks = fullPreBlocks(translateLessonHtml(html, locale, dictionaries));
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
  const html = await renderGuide(OBSERVATION);
  const localized = translateLessonHtml(html, 'he', dictionaries);
  const figure = localized.match(/<figure class="course-figure [\s\S]*?<\/figure>/u)?.[0] ?? '';
  assert.ok(figure, 'the figure is rendered');
  for (const [, label] of figure.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gu)) {
    const text = label!.trim();
    const first = [...text][0] ?? '';
    if (/[\u05d0-\u05ea]/u.test(text) && /^[A-Za-z0-9]/u.test(first))
      assert.fail(`Hebrew figure label starts with Latin or a number: ${text}`);
    assert.doesNotMatch(text, /\d \d{3}/u, `Hebrew figure number is split by a space: ${text}`);
  }
  for (const value of Object.values(dictionaries.he))
    assert.doesNotMatch(value, /ב־\s+ב-/u, 'no doubled Hebrew preposition before a link');
  for (const part of ['01', '02', '03']) {
    const catalog: unknown = JSON.parse(
      readFileSync(`scripts/i18n/hebrew/catalogs/guides__o1-observation-${part}.json`, 'utf8'),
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
  const page = renderStageMaturityPages().find(
    (entry) => entry.path === 'observation-maturity-map.html',
  );
  assert.ok(page);
  assert.match(
    page.content,
    /<a href="\.\/guides\/o1-observation\.html">Практика: наблюдение за результатом →<\/a>/u,
  );
  assert.doesNotMatch(
    page.content,
    /stage-maturity__note|guides\/(?:s3-openspec|d1-delivery|p4-metarepository)\.html/u,
  );
  assert.ok(
    findTranslation(
      'Практика: наблюдение за результатом →',
      loadEnglishDictionary(['top-maturity-03']),
    ),
  );
  assert.ok(
    findTranslation(
      'Практика: наблюдение за результатом →',
      hebrewDictionary('observation-maturity-map.html', process.cwd()),
    ),
  );
  const first = await readPageSource('docs/pages/sdlc-development/index.html');
  const stage07 = first.slice(first.indexOf('style="--i: 6"'), first.indexOf('style="--i: 7"'));
  assert.doesNotMatch(stage07, /route-stage--pending/u);
  const links = [...stage07.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)].map(
    ([, href, text]) => [href, text!.replace(/<[^>]+>/gu, '').trim()],
  );
  assert.deepEqual(links, [
    ['./observation-maturity-map.html', 'Карта зрелости'],
    ['./guides/o1-observation.html', 'Урок →'],
  ]);
});

await test('route strip, back/next navigation and next-step use the lesson from data', async () => {
  const strip = renderStrip(STEPS, routeState(STEPS, OBSERVATION, new Set()), OBSERVATION);
  assert.match(strip, /course-route__edge--prev" href="r1-release\.html"/u);
  assert.match(
    strip,
    /<span class="course-route__edge course-route__edge--next" role="link" aria-disabled="true"/u,
    'the last lesson has no next arrow',
  );
  assert.match(strip, /course-route__dot" href="o1-observation\.html"[^>]*aria-current="step"/u);
  assert.match(strip, /data-route-id="observation"/u);
  const observationDot = strip.match(/<li data-route-id="observation"[\s\S]*?<\/li>/u)?.[0];
  assert.ok(observationDot, 'observation dot is in the strip');
  assert.match(observationDot, /course-route__prep/u, 'own icon instead of a number');
  assert.doesNotMatch(observationDot, /course-route__number/u);
  assert.match(strip, /Проверка и выпуск\s+· Наблюдение за результатом/u);

  const releaseStrip = renderStrip(STEPS, routeState(STEPS, 'release', new Set()), 'release');
  assert.match(releaseStrip, /course-route__edge--next" href="o1-observation\.html"/u);

  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await renderGuide(OBSERVATION, undefined, undefined, footer);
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
  assertSabotageRejected(
    guideContent.stages[OBSERVATION],
    observationSabotageCases(),
    checkLessonParts,
  );
});
