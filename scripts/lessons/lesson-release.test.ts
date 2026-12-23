import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { nextStep } from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS } from '../../docs/pages/sdlc-development/route-strip/steps.ts';
import { guideContent } from '../guides/guide-content.ts';
import {
  checkLessonParts,
  exampleCommit,
  expectedFromRequirement,
  learningEnvironment,
} from './lesson-release-contract.ts';
import { releaseLessonSabotageCases } from './lesson-release-cases.ts';
import * as lessonTest from './lesson-test-support.ts';

const RELEASE = 'release';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonTest.lessonDictionaries('guides/r1-release.html');

const blockMarkers = {
  en: [
    'Example question: which fields prove the release passed',
    'Task question: what to do if after release',
  ],
  he: ['שאלת הדוגמה: אילו שדות מוכיחים', 'שאלת המשימה: מה לעשות אם לאחר השחרור'],
} as const;
const blockFieldStarts = {
  en: [
    'Version:',
    'Commit:',
    'Environment:',
    'Before release:',
    'After release:',
    'Decision basis:',
    'Decision made by:',
    'Return condition:',
    'Way back tested before release:',
    'Decision:',
  ],
  he: [
    'גרסה:',
    'קומיט:',
    'סביבה:',
    'לפני השחרור:',
    'אחרי השחרור:',
    'בסיס ההחלטה:',
    'ההחלטה התקבלה על ידי:',
    'תנאי החזרה:',
    'הדרך חזרה נבדקה לפני השחרור:',
    'החלטה:',
  ],
} as const;

const detachedHebrewPrefix =
  /(?:^|[>\s])(?:ב|ל|ו|מ|ה|כ|ש)(?:[\u2011\u05be-])?\s+(?:<code\b|[A-Za-z0-9])/gu;
const doubledHebrewPrefix =
  /[\u05d1\u05dc\u05d5\u05de][\u2011\u05be-]\s*[\u05d1\u05dc\u05d5\u05de][\u2011\u05be-]/u;

const visibleText = (html: string): string =>
  html
    .replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ')
    .replace(/<pre\b[\s\S]*?<\/pre>/giu, ' ')
    .replace(/<code\b[\s\S]*?<\/code>/giu, ' ')
    .replace(/<[^>]+>/gu, ' ');

await test('the release lesson is one unnumbered route step in Testing and release right after the testing lesson', () => {
  lessonTest.assertLessonRouteNumbers(
    routeNumbers,
    'existing step numbers stay intact; the release lesson has no number and follows the testing lesson',
  );
  assert.equal(courseNames.route.find((step) => step.id === RELEASE)?.group, 'check');
  assert.equal(courseNames.groups.check, 'Проверка и выпуск');
  assert.equal(courseNames.guides[RELEASE].file, 'r1-release.html');
  assert.equal(nextStep(STEPS, RELEASE)?.id, 'observation');
  const release = lessonTest.lessonSteps.find((step) => step.id === RELEASE);
  assert.ok(release);
  assert.equal(release.number, '');
  assert.equal(release.group, 'check');
  assert.equal(release.title, 'Решение о выпуске');
  assert.equal(
    lessonTest.lessonSteps.find((step) => step.id === 'testing')?.href,
    't1-testing.html',
  );
});

await test('English and Hebrew examples and templates keep line counts, record fields and the task record', async () => {
  const html = await lessonTest.renderLessonGuide(RELEASE);
  const english = await lessonTest.renderEnglishLesson(RELEASE);
  const ru = lessonTest.fullPreBlocks(html);
  assert.equal(ru[0]!.split('\n').length, 16);
  assert.equal(ru[1]!.split('\n').length, 15);
  assert.ok(ru[0]!.includes(expectedFromRequirement));
  assert.ok(
    ru[1]!.includes('Основание решения: <какое принятое требование обосновывает решение>.'),
  );
  assert.ok(ru[0]!.includes(learningEnvironment));
  assert.ok(ru[1]!.includes(learningEnvironment));
  for (const locale of ['en', 'he'] as const) {
    const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
    assert.doesNotMatch(localized, /[«»]/u, `${locale}: no Russian quotation marks`);
    const blocks = lessonTest.fullPreBlocks(localized);
    const markers = blockMarkers[locale];
    for (const [index, block] of blocks.entries()) {
      assert.ok(
        block.includes(markers[index]!),
        `${locale}: block ${index} keeps its own question`,
      );
      const lines = block.split('\n');
      const fieldStarts = blockFieldStarts[locale];
      for (const field of fieldStarts)
        assert.ok(
          lines.some((line) => line.startsWith(field)),
          `${locale}: ${field} in block ${index}`,
        );
      assert.match(
        block,
        locale === 'en' ? /^Record draft: .+$/mu : /^טיוטת הרשומה: .+$/mu,
        `${locale}: draft field in block ${index}`,
      );
    }
    if (locale === 'en') {
      assert.doesNotMatch(localized, /\brows?\b/iu, 'English uses lines, not rows');
      assert.ok(localized.includes('Show all · 16 lines'));
      assert.ok(localized.includes('Show all · 15 lines'));
      assert.match(blocks[0]!, /^Example subject: .*post-release check without deviations\.$/mu);
      assert.match(blocks[0]!, /^After release: .*no deviations\.$/mu);
      assert.match(blocks[0]!, /^Decision: continue the release\.$/mu);
      assert.match(blocks[1]!, /^Decision: <continue the release \| stop and go back>\.$/mu);
      assert.ok(blocks[0]!.includes(exampleCommit), 'English example keeps the full commit SHA');
      assert.ok(blocks[0]!.includes('1.4.0'));
      assert.doesNotMatch(
        blocks[1]!,
        /1\.4\.0|7c2e9a4|git tag|git revert|npm run check|npm run dev/u,
      );
      assert.ok(blocks[1]!.includes('full SHA from git rev-parse HEAD'));
      assert.ok(blocks[1]!.includes('who prepared the draft'));
    } else {
      assert.match(blocks[0]!, /^החלטה: להמשיך בשחרור\.$/mu);
      assert.match(blocks[1]!, /^החלטה: <להמשיך בשחרור \| לעצור ולחזור>\.$/mu);
      assert.ok(blocks[0]!.includes('10,000'));
      assert.ok(blocks[0]!.includes('100,000,000'));
      assert.ok(blocks[0]!.includes('9,999'));
      assert.ok(blocks[0]!.includes('100,000,001'));
      assert.ok(blocks[1]!.includes('9,999'));
      assert.doesNotMatch(blocks.join('\n'), /(?:9 999|10 000|100 000 000|100 000 001)/u);
      assert.ok(blocks[1]!.includes('SHA מלא'));
      assert.doesNotMatch(blocks.join('\n'), /מזהה SHA/u, 'Hebrew keeps full SHA');
      assert.doesNotMatch(blocks.join('\n'), /ברשומה חדשה/u, 'Hebrew names a new Git commit');
      assert.ok(localized.includes('בקומיט חדש'));
    }
  }
});

await test('Hebrew diagram labels keep Hebrew first, formatted numbers and full SHA, and prepositions stay attached', async () => {
  const english = await lessonTest.renderEnglishLesson(RELEASE);
  const localized = lessonTest.translateLessonHtml(english, 'he', dictionaries);
  const figure = lessonTest.hebrewLessonFigure(localized);
  lessonTest.assertHebrewFigureLabels(figure);
  assert.ok(figure.includes('דוגמה: מבדיקות להחלטת שחרור'), 'Hebrew figure caption is translated');
  assert.ok(figure.includes('10,000 ₽'), 'Hebrew figure formats the first amount with commas');
  assert.ok(
    figure.includes('ו־100,000,000 ₽'),
    'Hebrew figure joins the conjunction to the formatted second amount',
  );
  assert.ok(figure.includes('גרסה ו־SHA מלא'), 'Hebrew figure keeps version and full SHA');
  assert.ok(
    figure.includes('גיבוב SHA מלא'),
    'Hebrew figure starts the full hash label with Hebrew',
  );
  assert.ok(figure.includes('הכנה לחזרה'), 'Hebrew figure prepares the way back before release');
  assert.doesNotMatch(
    figure,
    /מזהה SHA|[\u0400-\u04ff]/u,
    'Hebrew figure has no lost full or Russian text',
  );
  assert.deepEqual(
    [...localized.matchAll(detachedHebrewPrefix)].map((match) => match[0]),
    [],
    'Hebrew prepositions stay attached to code and Latin names in the rendered page',
  );
  assert.doesNotMatch(
    visibleText(figure),
    doubledHebrewPrefix,
    'Hebrew prepositions are not doubled across catalog entries',
  );
  assert.doesNotMatch(localized, /ברשומה חדשה/u, 'Hebrew names a new Git commit');
  assert.doesNotMatch(localized, /מזהה SHA/u, 'Hebrew keeps full SHA in the page');
  assert.ok(localized.includes('בקומיט חדש'));
  assert.match(
    '<p>ב <code>release.md</code></p>',
    new RegExp(detachedHebrewPrefix.source, 'u'),
    'the check catches a detached Hebrew preposition',
  );
  assert.match('<p>ב־ <code>release.md</code></p>', new RegExp(detachedHebrewPrefix.source, 'u'));
  assert.match('ב\u2011ב-release.md', doubledHebrewPrefix);
});

await test('the stage 06 maturity map points Practice to the new lesson and the first page has two unique links', async () => {
  const page = lessonTest.lessonMaturityPage('release-maturity-map.html');
  assert.match(page, /<a href="\.\/guides\/r1-release\.html">Практика: решение о выпуске →<\/a>/u);
  assert.doesNotMatch(
    page,
    /stage-maturity__note|guides\/(?:s3-openspec|d1-delivery|p4-metarepository)\.html/u,
  );
  assert.equal(
    lessonTest.russianLessonText('Practice: release decision →', 'shared'),
    'Практика: решение о выпуске →',
  );
  assert.ok(
    lessonTest.hasHebrewLessonTranslation(
      'Practice: release decision →',
      'release-maturity-map.html',
    ),
  );
  for (const [phrase, russian] of [
    [
      'The team records the decision to continue the release or stop it and go back to the previous version, stating the observed reasons and the person responsible.',
      'Команда записывает решение продолжить выпуск или остановить его и вернуться к предыдущей версии, указывая наблюдаемые причины и ответственного.',
    ],
    [
      'Link deviations to the decision to continue the release or stop and go back to the previous version.',
      'Свяжите отклонения с решением продолжить выпуск или остановиться и вернуться к предыдущей версии.',
    ],
  ] as const) {
    assert.equal(
      lessonTest.russianLessonText(phrase, 'release-maturity-map'),
      russian,
      `Russian maturity map translates: ${phrase}`,
    );
    assert.ok(
      lessonTest.hasHebrewLessonTranslation(phrase, 'release-maturity-map.html'),
      `Hebrew maturity map translates: ${phrase}`,
    );
  }
  const stage06 = await lessonTest.homeStage(5);
  const links = lessonTest.homeStageLinks(stage06);
  assert.deepEqual(links, [
    ['./release-maturity-map.html', 'Карта зрелости'],
    ['./guides/r1-release.html', 'Урок →'],
  ]);
});

await test('testing lesson strip next edge leads to the release lesson', () => {
  const testingStrip = lessonTest.lessonStrip('testing');
  assert.match(testingStrip, /course-route__edge--next" href="r1-release\.html"/u);
});

await test('sabotage catches a lost part, missing self-check evidence and a template that hints the task answer', () => {
  lessonTest.assertSabotageRejected(
    guideContent.stages[RELEASE],
    releaseLessonSabotageCases(),
    checkLessonParts,
  );
});
