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
  learningEnvironment,
  releaseFile,
  taskQuestion,
} from './lesson-release-contract.ts';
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

const RELEASE = 'release';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonDictionaries('guides/r1-release.html', [
  'practice-r1-release-01',
  'practice-r1-release-02',
]);

await test('the release lesson is one unnumbered route step in Testing and release right after the testing lesson', () => {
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
      [RELEASE, ''],
      ['observation', ''],
      ['i1', '1'],
      ['i2', '2'],
      ['i3', '3'],
      ['i4', '4'],
    ],
    'existing step numbers stay intact; the release lesson has no number and follows the testing lesson',
  );
  assert.equal(
    Math.max(...courseNames.route.map((step) => Number.parseInt(step.number, 10) || 0)),
    7,
    'the course still has seven numbered steps',
  );
  assert.equal(courseNames.route.find((step) => step.id === RELEASE)?.group, 'check');
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[RELEASE]?.file, 'r1-release.html');
  assert.equal(guideContent.stages[RELEASE]?.next, null);
  const release = STEPS.find((step) => step.id === RELEASE);
  assert.ok(release);
  assert.equal(release.number, '');
  assert.equal(release.group, 'check');
  assert.equal(release.title, 'Решение о выпуске');
  assert.equal(STEPS.find((step) => step.id === 'testing')?.href, 't1-testing.html');
});

await test('the lesson has exactly five parts: goal, example, task, self-check, student result', async () => {
  const guide = guideContent.stages[RELEASE];
  checkLessonParts(guide);
  const html = await renderGuide(RELEASE);
  assert.match(html, /<header class="hero"><h1>Проверка и выпуск\s+· Решение о выпуске<\/h1>/u);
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
  assert.ok(check.includes(releaseFile), 'the student result names the concrete file');
  assertReadingBudget(html);
  const figure = guide.steps[0]!.figure?.html ?? '';
  assert.doesNotMatch(figure, /<script\b/iu);
});

await test('the five parts are present in Russian, English and Hebrew; the unnumbered lesson is labelled by the Testing and release group', async () => {
  const html = await renderGuide(RELEASE);
  assert.equal(
    routeStepLabelFor({ number: '', group: 'check', title: 'Решение о выпуске' }, 'en'),
    'Testing and release · Release decision',
  );
  assert.equal(
    findTranslation('Проверка и выпуск · Решение о выпуске', dictionaries.en),
    'Testing and release · Release decision',
  );
  assert.equal(
    findTranslation('Проверка и выпуск · Решение о выпуске', dictionaries.he),
    'בדיקות ושחרור · החלטת שחרור',
  );
  const expectedHeadings = {
    ru: /Проверка и выпуск\s+· Решение о выпуске/u,
    en: /Testing and release\s+· Release decision/u,
    he: /בדיקות ושחרור\s+· החלטת שחרור/u,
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
    assert.ok(localized.includes(releaseFile), `${locale}: student result file`);
    const text = localized.replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ').replace(/<[^>]+>/gu, ' ');
    assert.doesNotMatch(text, /[\u0400-\u04ff]/u, `${locale}: untranslated Russian text`);
  }
});

await test('English and Hebrew examples and templates keep the Russian line breaks and task question', async () => {
  const html = await renderGuide(RELEASE);
  const ru = fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  assert.equal(ru[0]!.split('\n').length, 17);
  assert.equal(ru[1]!.split('\n').length, 17);
  for (const locale of ['en', 'he'] as const) {
    const blocks = fullPreBlocks(translateLessonHtml(html, locale, dictionaries));
    assertPreBlockLineStructure(ru, blocks, locale);
    for (const [index, block] of blocks.entries()) {
      const markers =
        locale === 'en'
          ? [
              'Example question: which fields prove the release passed',
              'Task question: what to do if after release',
            ]
          : ['שאלת הדוגמה: אילו שדות מוכיחים', 'שאלת המשימה: מה לעשות אם לאחר השחרור'];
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
  assert.ok(ru[0]!.includes(learningEnvironment));
  assert.ok(ru[1]!.includes(learningEnvironment));
});

await test('Hebrew diagram labels keep Hebrew first and no doubled preposition in the catalogs', async () => {
  const html = await renderGuide(RELEASE);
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

await test('the stage 06 maturity map points Practice to the new lesson and the first page has two unique links', async () => {
  const page = renderStageMaturityPages().find(
    (entry) => entry.path === 'release-maturity-map.html',
  );
  assert.ok(page);
  assert.match(
    page.content,
    /<a href="\.\/guides\/r1-release\.html">Практика: решение о выпуске →<\/a>/u,
  );
  assert.doesNotMatch(
    page.content,
    /guides\/p4-metarepository\.html|Своего урока у этапа пока нет/u,
  );
  assert.ok(
    findTranslation('Практика: решение о выпуске →', loadEnglishDictionary(['top-maturity-03'])),
  );
  assert.ok(
    findTranslation(
      'Практика: решение о выпуске →',
      hebrewDictionary('release-maturity-map.html', process.cwd()),
    ),
  );
  const first = await readPageSource('docs/pages/sdlc-development/index.html');
  const stage06 = first.slice(first.indexOf('style="--i: 5"'), first.indexOf('style="--i: 6"'));
  const links = [...stage06.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)].map(
    ([, href, text]) => [href, text!.replace(/<[^>]+>/gu, '').trim()],
  );
  assert.deepEqual(links, [
    ['./release-maturity-map.html', 'Карта зрелости'],
    ['./guides/r1-release.html', 'Урок →'],
  ]);
});

await test('route strip, back/next navigation and next-step use the lesson from data', async () => {
  const strip = renderStrip(STEPS, routeState(STEPS, RELEASE, new Set()), RELEASE);
  assert.match(strip, /course-route__edge--prev" href="t1-testing\.html"/u);
  assert.match(
    strip,
    /course-route__edge--next" href="o1-observation\.html"/u,
    'the release decision leads on to the observation lesson',
  );
  assert.match(strip, /course-route__dot" href="r1-release\.html"[^>]*aria-current="step"/u);
  assert.match(strip, /data-route-id="release"/u);
  const releaseDot = strip.match(/<li data-route-id="release"[\s\S]*?<\/li>/u)?.[0];
  assert.ok(releaseDot, 'release dot is in the strip');
  assert.match(releaseDot, /course-route__prep/u, 'own icon instead of a number');
  assert.doesNotMatch(releaseDot, /course-route__number/u);
  assert.match(strip, /Проверка и выпуск\s+· Решение о выпуске/u);

  const testingStrip = renderStrip(STEPS, routeState(STEPS, 'testing', new Set()), 'testing');
  assert.match(testingStrip, /course-route__edge--next" href="r1-release\.html"/u);

  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await renderGuide(RELEASE, undefined, undefined, footer);
  assert.equal(footer.nextHref, 'o1-observation.html');
  assert.match(
    footer.nextText.replaceAll('\u00a0', ' '),
    /^Проверка и выпуск · Наблюдение за результатом →$/u,
  );
  assert.ok(
    footer.extraLinks.some((link) =>
      link.includes('id="prev-stage" rel="prev" href="t1-testing.html"'),
    ),
    'the previous link returns to the testing lesson',
  );
});

type SabotageCase = [string, (guide: GuideShape) => void];

const exampleSabotageCases = (): SabotageCase[] => [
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
    'example question',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        exampleQuestion,
        '',
      );
    },
  ],
  [
    'example learning environment',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        learningEnvironment,
        '',
      );
    },
  ],
  [
    'example verification link',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        '[verification.md](verification.md)',
        'verification.md',
      );
    },
  ],
  [
    'example post-release result',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        /^После выпуска: .*\n/mu,
        '',
      );
    },
  ],
  [
    'example rollback condition',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        /^Условие возврата: .*\n/mu,
        '',
      );
    },
  ],
  [
    'example rollback method',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        /^Способ вернуться проверен до выпуска: .*\n/mu,
        '',
      );
    },
  ],
  [
    'example decision',
    (guide) => {
      guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
        /^Решение: выпустить\.$/mu,
        '',
      );
    },
  ],
];

const taskSabotageCases = (): SabotageCase[] => [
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
    'template ready answer',
    (guide) => {
      guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
        'Решение: <выпустить | ограничить | остановить>.',
        'Решение: остановить.',
      );
    },
  ],
  [
    'template learning environment',
    (guide) => {
      guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
        learningEnvironment,
        '',
      );
    },
  ],
  [
    'template rollback method',
    (guide) => {
      guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
        /^Способ вернуться проверен до выпуска: .*\n/mu,
        '',
      );
    },
  ],
  [
    'template says to overwrite the file',
    (guide) => {
      guide.steps[0]!.examples![0]!.label = 'Шаблон · release.md (скопируйте в файл)';
    },
  ],
  [
    'task question is missing from actions',
    (guide) => {
      guide.steps[0]!.actions[1] = guide.steps[0]!.actions[1]!.replace(
        taskQuestion,
        'Вопрос задания без формулировки.',
      );
    },
  ],
  [
    'task loses the OpenSpec validation',
    (guide) => {
      guide.steps[0]!.actions[4] = guide.steps[0]!.actions[4]!.replace(
        'npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta',
        'npm exec openspec -- validate',
      );
    },
  ],
  [
    'task loses the rollback tag command',
    (guide) => {
      guide.steps[0]!.actions[3] = guide.steps[0]!.actions[3]!.replace(
        'git tag -a v1.4.0 -m "limit-credit-amount 1.4.0"',
        'echo tag',
      );
    },
  ],
  [
    'task loses the human decision boundary',
    (guide) => {
      guide.steps[0]!.actions[2] = guide.steps[0]!.actions[2]!.replace(/Модель \(ИИ\).*/u, '');
    },
  ],
  [
    'roles lose the human owner',
    (guide) => {
      guide.roles = ['Модель (ИИ) готовит черновик.', 'Модель готовит черновик.'];
    },
  ],
  ['task', (guide) => (guide.steps[0]!.actions = [])],
  ['self-check', (guide) => (guide.check = guide.check.slice(0, 2))],
  ['worked answer', (guide) => (guide.checkAnswer = '')],
  [
    'worked answer speaks about the example',
    (guide) => {
      guide.checkAnswer = (guide.checkAnswer ?? '').replace('В задании', 'В примере');
    },
  ],
  ['result file', (guide) => (guide.output = 'done')],
];

await test('sabotage catches a lost part, missing self-check evidence and a template that contains the task answer', () => {
  assertSabotageRejected(
    guideContent.stages[RELEASE],
    [...exampleSabotageCases(), ...taskSabotageCases()],
    checkLessonParts,
  );
});
