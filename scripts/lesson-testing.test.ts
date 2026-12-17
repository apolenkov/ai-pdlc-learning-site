import assert from 'node:assert/strict';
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
  expectedFromRequirement,
  revisitCondition,
  taskQuestion,
  verificationFile,
} from './lesson-testing-contract.ts';
import {
  assertClosedWorkedAnswer,
  assertPreBlockLineStructure,
  assertReadingBudget,
  type GuideShape,
} from './lesson-contract-common.ts';
import {
  assertSabotageRejected,
  fullPreBlocks,
  lessonDictionaries,
  translateLessonHtml,
} from './lesson-test-support.ts';

const TESTING = 'testing';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonDictionaries('guides/t1-testing.html', [
  'practice-t1-testing-01',
  'practice-t1-testing-02',
]);

await test('the testing lesson is one unnumbered route step in Testing and release after the development workshop', () => {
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
      [TESTING, ''],
      ['release', ''],
      ['observation', ''],
      ['i1', '1'],
      ['i2', '2'],
      ['i3', '3'],
      ['i4', '4'],
    ],
    'existing step numbers stay intact; the testing lesson has no number and follows the workshop',
  );
  assert.equal(
    Math.max(...courseNames.route.map((step) => Number.parseInt(step.number, 10) || 0)),
    7,
    'the course still has seven numbered steps',
  );
  assert.equal(
    courseNames.route.find((step) => step.id === TESTING)?.group,
    'check',
    'the testing lesson belongs to the new route group',
  );
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[TESTING]?.file, 't1-testing.html');
  assert.equal(guideContent.stages[TESTING]?.next, null);
  assert.equal(guideContent.stages.delivery?.next, TESTING);
  const testing = STEPS.find((step) => step.id === TESTING);
  assert.ok(testing);
  assert.equal(testing.number, '');
  assert.equal(testing.group, 'check');
  assert.equal(testing.title, 'Тестирование и доказательства');
});

await test('the lesson has exactly five parts: goal, example, task, self-check, student result', async () => {
  const guide = guideContent.stages[TESTING];
  checkLessonParts(guide);
  const html = await renderGuide(TESTING);
  assert.match(
    html,
    /<header class="hero"><h1>Проверка и выпуск\s+· Тестирование и доказательства<\/h1>/u,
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
  assert.ok(check.includes(verificationFile), 'the student result names the concrete file');
  assertReadingBudget(html);
  const figure = guide.steps[0]!.figure?.html ?? '';
  assert.doesNotMatch(figure, /<script\b/iu);
});

await test('the five parts are present in Russian, English and Hebrew; the unnumbered lesson is labelled by the Testing and release group', async () => {
  const html = await renderGuide(TESTING);
  assert.equal(
    routeStepLabelFor({ number: '', group: 'check', title: 'Тестирование и доказательства' }, 'en'),
    'Testing and release · Testing and evidence',
  );
  assert.equal(
    findTranslation('Проверка и выпуск · Тестирование и доказательства', dictionaries.en),
    'Testing and release · Testing and evidence',
  );
  assert.equal(
    findTranslation('Проверка и выпуск · Тестирование и доказательства', dictionaries.he),
    'בדיקות ושחרור · בדיקות והוכחות',
  );
  const expectedHeadings = {
    ru: /Проверка и выпуск\s+· Тестирование и доказательства/u,
    en: /Testing and release\s+· Testing and evidence/u,
    he: /בדיקות ושחרור\s+· בדיקות והוכחות/u,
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
    assert.ok(localized.includes(verificationFile), `${locale}: student result file`);
    const text = localized.replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ').replace(/<[^>]+>/gu, ' ');
    assert.doesNotMatch(text, /[\u0400-\u04ff]/u, `${locale}: untranslated Russian text`);
  }
});

await test('English and Hebrew examples and templates keep the Russian line breaks and task question', async () => {
  const html = await renderGuide(TESTING);
  const ru = fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  for (const locale of ['en', 'he'] as const) {
    const blocks = fullPreBlocks(translateLessonHtml(html, locale, dictionaries));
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
    }
  }
  assert.ok(ru[0]!.includes(exampleQuestion));
  assert.ok(ru[1]!.includes(taskQuestion));
  assert.ok(ru[0]!.includes(expectedFromRequirement));
  assert.ok(ru[1]!.includes(expectedFromRequirement));
  assert.ok(ru[0]!.includes(revisitCondition));
  assert.ok(ru[1]!.includes(revisitCondition));
});

await test('Hebrew diagram labels keep Hebrew first and no doubled preposition in the catalogs', async () => {
  const html = await renderGuide(TESTING);
  const localized = translateLessonHtml(html, 'he', dictionaries);
  const figure = localized.match(/<figure class="course-figure [\s\S]*?<\/figure>/u)?.[0] ?? '';
  assert.ok(figure, 'the figure is rendered');
  for (const [, label] of figure.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gu)) {
    const text = label!.trim();
    const first = [...text][0] ?? '';
    if (/[\u05d0-\u05ea]/u.test(text) && /^[A-Za-z0-9]/u.test(first))
      assert.fail(`Hebrew figure label starts with Latin or a number: ${text}`);
  }
  for (const value of Object.values(dictionaries.he))
    assert.doesNotMatch(value, /ב־\s+ב-/u, 'no doubled Hebrew preposition before a link');
});

await test('the stage 05 maturity map points Practice to the new lesson and the first page has two unique links', async () => {
  const page = renderStageMaturityPages().find(
    (entry) => entry.path === 'testing-maturity-map.html',
  );
  assert.ok(page);
  assert.match(
    page.content,
    /<a href="\.\/guides\/t1-testing\.html">Практика: тестирование и доказательства →<\/a>/u,
  );
  assert.doesNotMatch(page.content, /guides\/d1-delivery\.html|Своего урока у этапа пока нет/u);
  assert.ok(
    findTranslation(
      'Практика: тестирование и доказательства →',
      loadEnglishDictionary(['top-maturity-03']),
    ),
  );
  assert.ok(
    findTranslation(
      'Практика: тестирование и доказательства →',
      hebrewDictionary('testing-maturity-map.html', process.cwd()),
    ),
  );
  const first = await readPageSource('docs/pages/sdlc-development/index.html');
  const stage05 = first.slice(first.indexOf('style="--i: 4"'), first.indexOf('style="--i: 5"'));
  const links = [...stage05.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)].map(
    ([, href, text]) => [href, text!.replace(/<[^>]+>/gu, '').trim()],
  );
  assert.deepEqual(links, [
    ['./testing-maturity-map.html', 'Карта зрелости'],
    ['./guides/t1-testing.html', 'Урок →'],
  ]);
});

await test('route strip, back/next navigation and next-step use the lesson from data', async () => {
  const strip = renderStrip(STEPS, routeState(STEPS, TESTING, new Set()), TESTING);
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

  const deliveryStrip = renderStrip(STEPS, routeState(STEPS, 'delivery', new Set()), 'delivery');
  assert.match(deliveryStrip, /course-route__edge--next" href="t1-testing\.html"/u);
  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await renderGuide('delivery', undefined, undefined, footer);
  assert.equal(footer.nextHref, 't1-testing.html');
  assert.match(
    footer.nextText.replaceAll('\u00a0', ' '),
    /^Проверка и выпуск · Тестирование и доказательства →$/u,
  );
  const testingFooter = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await renderGuide(TESTING, undefined, undefined, testingFooter);
  assert.equal(testingFooter.nextHref, 'r1-release.html');
  assert.match(
    testingFooter.nextText.replaceAll('\u00a0', ' '),
    /^Проверка и выпуск · Решение о выпуске →$/u,
  );
});

await test('sabotage catches a lost part, missing self-check evidence and a template that overwrites the file', () => {
  const base = guideContent.stages[TESTING];
  const cases: [string, (guide: GuideShape) => void][] = [
    ['goal', (guide) => (guide.summary = '')],
    ['example', (guide) => delete guide.steps[0]!.example],
    [
      'example expected source line',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          expectedFromRequirement,
          '',
        );
      },
    ],
    [
      'example boundary row',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          /^\| Диапазон суммы \| Верхняя граница включена.*\n/mu,
          '',
        );
      },
    ],
    [
      'example sabotage line',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          /Одной правкой ослабить нижнюю границу.*\n/u,
          '',
        );
      },
    ],
    [
      'example external failure row',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          /^\| Диапазон суммы \| Сбой системы банка.*\n/mu,
          '',
        );
      },
    ],
    [
      'example revisit condition',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          revisitCondition,
          '',
        );
      },
    ],
    ['template', (guide) => (guide.steps[0]!.examples = [])],
    [
      'template task question',
      (guide) => {
        guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
          taskQuestion,
          '',
        );
      },
    ],
    [
      'template says to overwrite the file',
      (guide) => {
        guide.steps[0]!.examples![0]!.label = 'Шаблон · verification.md (скопируйте в файл)';
      },
    ],
    [
      'task question is missing from actions',
      (guide) => {
        guide.steps[0]!.actions[1] = guide.steps[0]!.actions[1]!.replace(
          /Вопрос задания:.*?Схема и пример разбирают другую часть изменения/u,
          'Схема и пример разбирают другую часть изменения',
        );
      },
    ],
    [
      'task loses the OpenSpec validation',
      (guide) => {
        guide.steps[0]!.actions[4] = guide.steps[0]!.actions[4]!.replace(
          /npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta/u,
          'npm exec openspec -- validate',
        );
      },
    ],
    ['task', (guide) => (guide.steps[0]!.actions = [])],
    ['self-check', (guide) => (guide.check = guide.check.slice(0, 2))],
    ['worked answer', (guide) => (guide.checkAnswer = '')],
    ['result file', (guide) => (guide.output = 'done')],
  ];
  assertSabotageRejected(base, cases, checkLessonParts);
});
