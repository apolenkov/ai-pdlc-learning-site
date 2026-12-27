import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { guideContent } from '../../guides/guide-content.ts';
import * as lessonTest from '../lesson-test-support.ts';
import { releaseLessonSabotageCases } from './lesson-release-cases.ts';
import {
  checkLessonParts,
  exampleCommit,
  expectedFromRequirement,
  learningEnvironment,
} from './lesson-release-contract.ts';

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
const draftField = {
  en: /^Record draft: .+$/mu,
  he: /^טיוטת הרשומה: .+$/mu,
} as const;

type BlockLocale = keyof typeof blockFieldStarts;

/** One localized full block: its own question, every record field on its own line, the draft field. */
const assertBlockShape = (locale: BlockLocale, index: number, block: string): void => {
  const marker = blockMarkers[locale][index];
  assert.ok(marker, `${locale}: block ${index} has its own question marker`);
  assert.ok(block.includes(marker), `${locale}: block ${index} keeps its own question`);
  const lines = block.split('\n');
  const missingFields = blockFieldStarts[locale].filter(
    (field) => !lines.some((line) => line.startsWith(field)),
  );
  assert.deepEqual(
    missingFields,
    [],
    `${locale}: every record field starts its own line in block ${index}`,
  );
  assert.match(block, draftField[locale], `${locale}: draft field in block ${index}`);
};

const assertEnglishRecord = (localized: string, blocks: readonly string[]): void => {
  const [example, template] = blocks;
  assert.ok(example, 'en: the example block is rendered');
  assert.ok(template, 'en: the template block is rendered');
  assert.doesNotMatch(localized, /\brows?\b/iu, 'English uses lines, not rows');
  assert.ok(localized.includes('Show all · 16 lines'));
  assert.ok(localized.includes('Show all · 15 lines'));
  assert.match(example, /^Example subject: .*post-release check without deviations\.$/mu);
  assert.match(example, /^After release: .*no deviations\.$/mu);
  assert.match(example, /^Decision: continue the release\.$/mu);
  assert.match(template, /^Decision: <continue the release \| stop and go back>\.$/mu);
  assert.ok(example.includes(exampleCommit), 'English example keeps the full commit SHA');
  assert.ok(example.includes('1.4.0'));
  assert.doesNotMatch(
    template,
    /1\.4\.0|4f2c9a1|git tag|git revert|npm run check|npm run dev/u,
    'en: the template keeps no ready values',
  );
  assert.ok(template.includes('full SHA from git rev-parse HEAD'));
  assert.ok(template.includes('who prepared the draft'));
};

const assertHebrewRecord = (localized: string, blocks: readonly string[]): void => {
  const [example, template] = blocks;
  assert.ok(example, 'he: the example block is rendered');
  assert.ok(template, 'he: the template block is rendered');
  assert.match(example, /^החלטה: להמשיך בשחרור\.$/mu);
  assert.match(template, /^החלטה: <להמשיך בשחרור \| לעצור ולחזור>\.$/mu);
  assert.ok(example.includes('10,000'));
  assert.ok(example.includes('100,000,000'));
  assert.ok(example.includes('9,999'));
  assert.ok(example.includes('100,000,001'));
  assert.ok(template.includes('9,999'));
  assert.doesNotMatch(blocks.join('\n'), /(?:9 999|10 000|100 000 000|100 000 001)/u);
  assert.ok(template.includes('SHA מלא'));
  assert.doesNotMatch(blocks.join('\n'), /מזהה SHA/u, 'Hebrew keeps full SHA');
  assert.doesNotMatch(blocks.join('\n'), /ברשומה חדשה/u, 'Hebrew names a new Git commit');
  assert.ok(localized.includes('בקומיט חדש'));
};

const recordChecks = { en: assertEnglishRecord, he: assertHebrewRecord } as const;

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
  assert.equal(lessonTest.nextLessonId(RELEASE), 'observation');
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
  const [ruExample, ruTemplate] = lessonTest.fullPreBlocks(html);
  assert.ok(ruExample, 'the Russian page renders the example block');
  assert.ok(ruTemplate, 'the Russian page renders the template block');
  assert.equal(ruExample.split('\n').length, 16);
  assert.equal(ruTemplate.split('\n').length, 15);
  assert.ok(ruExample.includes(expectedFromRequirement));
  assert.ok(
    ruTemplate.includes('Основание решения: <какое принятое требование обосновывает решение>.'),
  );
  assert.ok(ruExample.includes(learningEnvironment));
  assert.ok(ruTemplate.includes(learningEnvironment));
  for (const locale of ['en', 'he'] as const) {
    const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
    assert.doesNotMatch(localized, /[«»]/u, `${locale}: no Russian quotation marks`);
    const blocks = lessonTest.fullPreBlocks(localized);
    for (const [index, block] of blocks.entries()) assertBlockShape(locale, index, block);
    recordChecks[locale](localized, blocks);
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

await test('the stage 06 card opens the lesson and the maturity map leaves links to the switch', async () => {
  lessonTest.assertMapLeavesLinksToSwitch('release-maturity-map.html');
  const phrase =
    'The team records the decision to continue the release or stop it and go back to the previous version, stating the observed reasons and the person responsible.';
  assert.equal(
    lessonTest.russianLessonText(phrase, 'release-maturity-map'),
    'Команда записывает решение продолжить выпуск или остановить его и вернуться к предыдущей версии, указывая наблюдаемые причины и ответственного.',
  );
  assert.ok(lessonTest.hasHebrewLessonTranslation(phrase, 'release-maturity-map.html'));
  const stage06 = await lessonTest.homeStage(5);
  const links = lessonTest.homeStageLinks(stage06);
  assert.deepEqual(links, [
    ['./guides/r1-release.html', 'Обучение →'],
    ['./release-maturity-map.html', 'Уровень зрелости'],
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

await test('the temporary copy installs dependencies after either revert and before checks', () => {
  const actions = guideContent.stages[RELEASE].steps.flatMap((step) => step.actions).join('\n');
  assert.match(
    actions,
    /git clone [\s\S]*git revert --no-edit &lt;FULL_SHA&gt;[\s\S]*git revert --no-edit -m 1 &lt;FULL_SHA&gt;[\s\S]*<pre><code>npm ci<\/code><\/pre>[\s\S]*<pre><code>npm run check<\/code><\/pre>/u,
  );
});
