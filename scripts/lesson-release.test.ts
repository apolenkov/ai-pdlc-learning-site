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
  exampleCommit,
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
} from './lesson-contract-common.ts';
import { releaseLessonSabotageCases } from './lesson-release-cases.ts';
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
  'practice-r1-release-03',
]);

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
    assert.doesNotMatch(
      visibleText(localized),
      /[\u0400-\u04ff]/u,
      `${locale}: untranslated Russian prose`,
    );
  }
});

await test('English and Hebrew examples and templates keep line breaks, task question and record fields', async () => {
  const html = await renderGuide(RELEASE);
  const ru = fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  assert.equal(ru[0]!.split('\n').length, 16);
  assert.equal(ru[1]!.split('\n').length, 15);
  assert.ok(ru[0]!.includes(exampleQuestion));
  assert.ok(ru[1]!.includes(taskQuestion));
  assert.ok(ru[0]!.includes(expectedFromRequirement));
  assert.ok(
    ru[1]!.includes('Основание решения: <какое принятое требование обосновывает решение>.'),
  );
  assert.ok(ru[0]!.includes(learningEnvironment));
  assert.ok(ru[1]!.includes(learningEnvironment));
  for (const locale of ['en', 'he'] as const) {
    const localized = translateLessonHtml(html, locale, dictionaries);
    assert.doesNotMatch(localized, /[«»]/u, `${locale}: no Russian quotation marks`);
    const blocks = fullPreBlocks(localized);
    assertPreBlockLineStructure(ru, blocks, locale);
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
    /stage-maturity__note|guides\/(?:s3-openspec|d1-delivery|p4-metarepository)\.html/u,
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
  for (const phrase of [
    'Команда записывает решение продолжить выпуск или остановить его и вернуться к предыдущей версии, указывая наблюдаемые причины и ответственного.',
    'Свяжите отклонения с решением продолжить выпуск или остановиться и вернуться к предыдущей версии.',
  ]) {
    assert.ok(
      findTranslation(phrase, loadEnglishDictionary(['top-maturity-03'])),
      `English maturity map translates: ${phrase}`,
    );
    assert.ok(
      findTranslation(phrase, hebrewDictionary('release-maturity-map.html', process.cwd())),
      `Hebrew maturity map translates: ${phrase}`,
    );
  }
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

await test('sabotage catches a lost part, missing self-check evidence and a template that hints the task answer', () => {
  assertSabotageRejected(
    guideContent.stages[RELEASE],
    releaseLessonSabotageCases(),
    checkLessonParts,
  );
});
