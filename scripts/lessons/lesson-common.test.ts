import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { guideContent } from '../guides/guide-content.ts';
import { assertPreBlockLineStructure, assertReadingBudget } from './lesson-contract-common.ts';
import { type LessonCase, LESSONS } from './lesson-table.ts';
import * as lessonTest from './lesson-test-support.ts';

const localizedProse = (html: string, scope: LessonCase['cyrillicScope']): string => {
  if (scope === 'visible')
    return html
      .replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ')
      .replace(/<pre\b[\s\S]*?<\/pre>/giu, ' ')
      .replace(/<code\b[\s\S]*?<\/code>/giu, ' ')
      .replace(/<[^>]+>/gu, ' ');
  if (scope === 'svg-and-tags')
    return html.replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ').replace(/<[^>]+>/gu, ' ');
  return html.replace(/<[^>]+>/gu, ' ');
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

const headingPattern = (label: string): RegExp =>
  new RegExp(escapeRegExp(label).replaceAll(' ', '\\s+'), 'u');

const assertRetiredNumber = (text: string, lesson: LessonCase, suffix = ''): void => {
  if (lesson.retiredNumber)
    assert.doesNotMatch(text, lesson.retiredNumber, `${lesson.id}${suffix}: retired number`);
};

const assertFiveParts = async (lesson: LessonCase): Promise<void> => {
  const guide = guideContent.stages[lesson.id];
  lesson.checkParts(guide);
  const html = await lessonTest.renderLessonGuide(lesson.id);
  lessonTest.assertLessonHeading(
    html,
    headingPattern(lesson.routeLabel.ru),
    `${lesson.id}: ru heading`,
  );
  lessonTest.assertRenderedLessonPage(html, lesson.resultFile, {
    figure: lesson.renderedPageFigure,
  });
  assertReadingBudget(html);
  if (lesson.figureNoScript) {
    const figure = guide.steps[0]?.figure?.html ?? '';
    assert.doesNotMatch(figure, /<script\b/iu, `${lesson.id}: figure has no script`);
  }
  assertRetiredNumber(html, lesson);
};

type LessonDictionaries = ReturnType<typeof lessonTest.lessonDictionaries>;
interface LessonTranslation {
  lesson: LessonCase;
  english: string;
  dictionaries: LessonDictionaries;
}

const assertLocalizedLesson = (
  { lesson, english, dictionaries }: LessonTranslation,
  locale: 'en' | 'he',
): void => {
  const localized = lessonTest.translateLessonHtml(english, locale, dictionaries);
  lessonTest.assertLessonHeading(
    localized,
    headingPattern(lesson.routeLabel[locale]),
    `${lesson.id}: ${locale}`,
  );
  lessonTest.assertLocalizedLessonFrame(localized, locale, lesson.resultFile);
  assert.doesNotMatch(
    localizedProse(localized, lesson.cyrillicScope),
    /[\u0400-\u04ff]/u,
    `${lesson.id}: ${locale} untranslated Russian text`,
  );
  assertRetiredNumber(localized, lesson, ` ${locale}`);
};

const assertThreeLanguages = async (lesson: LessonCase): Promise<void> => {
  const html = await lessonTest.renderLessonGuide(lesson.id);
  const english = await lessonTest.renderEnglishLesson(lesson.id);
  const dictionaries = lessonTest.lessonDictionaries(lesson.guideFile);
  assert.equal(
    await lessonTest.englishRouteLabel(lesson.id),
    lesson.routeLabel.en,
    `${lesson.id}: English route label`,
  );
  assert.equal(
    lessonTest
      .findLessonTranslation(lesson.routeLabel.en, dictionaries.ru)
      ?.replaceAll('\u00a0', ' '),
    lesson.routeLabel.ru,
    `${lesson.id}: Russian route label`,
  );
  assert.equal(
    lessonTest.findLessonTranslation(lesson.routeLabel.en, dictionaries.he),
    lesson.routeLabel.he,
    `${lesson.id}: Hebrew route label`,
  );
  lessonTest.assertLessonHeading(
    html,
    headingPattern(lesson.routeLabel.ru),
    `${lesson.id}: ru heading`,
  );
  assertRetiredNumber(html, lesson);
  const context: LessonTranslation = { lesson, english, dictionaries };
  for (const locale of ['en', 'he'] as const) assertLocalizedLesson(context, locale);
};

const assertQuestion = (block: string | undefined, marker: string, message: string): void => {
  assert.ok(block?.includes(marker), message);
};

const assertOwnQuestions = (lesson: LessonCase, ru: readonly string[]): void => {
  if (!lesson.blocks) return;
  assertQuestion(ru[0], lesson.blocks.ru[0], `${lesson.id}: ru example keeps its question`);
  assertQuestion(ru[1], lesson.blocks.ru[1], `${lesson.id}: ru template keeps its question`);
};

const assertTranslatedBlocks = (
  { lesson, english, dictionaries, ru }: LessonTranslation & { ru: readonly string[] },
  locale: 'en' | 'he',
): void => {
  const blocks = lessonTest.fullPreBlocks(
    lessonTest.translateLessonHtml(english, locale, dictionaries),
  );
  assertPreBlockLineStructure(ru, blocks, `${lesson.id}: ${locale}`);
  const markers = lesson.blocks?.[locale];
  if (!markers) return;
  assertQuestion(blocks[0], markers[0], `${lesson.id}: ${locale} example keeps its question`);
  assertQuestion(blocks[1], markers[1], `${lesson.id}: ${locale} template keeps its question`);
};

const assertLessonBlocks = async (lesson: LessonCase): Promise<void> => {
  const html = await lessonTest.renderLessonGuide(lesson.id);
  const english = await lessonTest.renderEnglishLesson(lesson.id);
  const dictionaries = lessonTest.lessonDictionaries(lesson.guideFile);
  const ru = lessonTest.fullPreBlocks(html);
  assert.equal(ru.length, 2, `${lesson.id}: example and template full blocks`);
  assertOwnQuestions(lesson, ru);
  const context = { lesson, english, dictionaries, ru };
  for (const locale of ['en', 'he'] as const) assertTranslatedBlocks(context, locale);
};

const assertLessonStrip = (lesson: LessonCase): void => {
  const strip = lessonTest.lessonStrip(lesson.id);
  assert.ok(strip.includes(`data-route-id="${lesson.id}"`), `${lesson.id}: the strip names it`);
  assert.ok(
    strip.includes(`course-route__edge--prev" href="${lesson.strip.prevHref}"`),
    `${lesson.id}: the previous edge leads to the neighbour lesson`,
  );
  assert.ok(
    strip.includes(`course-route__edge--next" href="${lesson.strip.nextHref}"`),
    `${lesson.id}: the next edge leads to the following place`,
  );
  assert.match(
    strip,
    new RegExp(
      `course-route__dot" href="${escapeRegExp(lesson.strip.dotHref)}"[^>]*aria-current="step"`,
      'u',
    ),
    `${lesson.id}: the current lesson dot is marked in the strip`,
  );
  assert.match(strip, lesson.strip.label, `${lesson.id}: the strip labels the lesson group`);
  const dot = new RegExp(`<li data-route-id="${lesson.id}"[\\s\\S]*?<\\/li>`, 'u').exec(strip)?.[0];
  assert.ok(dot, `${lesson.id}: the lesson dot is in the strip`);
  assert.match(dot, /course-route__prep/u, `${lesson.id}: own icon instead of a number`);
  assert.doesNotMatch(dot, /course-route__number/u, `${lesson.id}: no step number`);
  assertRetiredNumber(dot, lesson, ' dot');
};

const assertLessonFooter = async (lesson: LessonCase): Promise<void> => {
  const footer = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await lessonTest.renderLessonGuide(lesson.id, footer);
  assert.equal(footer.nextHref, lesson.footer.nextHref, `${lesson.id}: next lesson href`);
  assert.match(
    footer.nextText.replaceAll('\u00a0', ' '),
    lesson.footer.nextText,
    `${lesson.id}: next lesson label`,
  );
  const prevHref = lesson.footer.prevHref;
  if (prevHref)
    assert.ok(
      footer.extraLinks.some((link) =>
        link.includes(`id="prev-stage" rel="prev" href="${prevHref}"`),
      ),
      `${lesson.id}: the previous link returns to the neighbour lesson`,
    );
};

await test('every lesson has five parts: goal, example, task, self-check and student result', async () => {
  for (const lesson of LESSONS) await assertFiveParts(lesson);
});

await test('every lesson has its five parts in Russian, English and Hebrew and its group label', async () => {
  for (const lesson of LESSONS) await assertThreeLanguages(lesson);
});

await test('every lesson keeps its example and template blocks whole with their own question', async () => {
  for (const lesson of LESSONS) await assertLessonBlocks(lesson);
});

await test('every lesson names goal, why and use, and shows the worked example before the task', async () => {
  for (const lesson of LESSONS) {
    const html = await lessonTest.renderLessonGuide(lesson.id);
    assert.match(html, /<section class="lesson-goal"/u, `${lesson.id}: goal`);
    assert.match(html, /<div class="step-why"><strong>Зачем:<\/strong>/u, `${lesson.id}: why`);
    const example = html.indexOf('<div class="step-example');
    const task = html.search(/<h4>Ваше\s+задание<\/h4>/u);
    assert.ok(example >= 0 && example < task, `${lesson.id}: the example stands before the task`);
    assert.ok(task < html.lastIndexOf('<div class="step-example'), `${lesson.id}: the template`);
    assert.match(html, /<p class="course-application">/u, `${lesson.id}: where to apply`);
  }
});

await test('every lesson route strip, navigation and footer take links and labels from data', async () => {
  for (const lesson of LESSONS) {
    assertLessonStrip(lesson);
    await assertLessonFooter(lesson);
  }
});

await test('post-delivery lessons read and extend the archived change only', () => {
  for (const id of ['testing', 'release', 'observation'] as const) {
    const guide = guideContent.stages[id];
    const actions = guide.steps.flatMap((step) => step.actions).join('\n');
    assert.ok(
      actions.includes(
        'openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md',
      ),
      id,
    );
    assert.doesNotMatch(JSON.stringify(guide), /openspec\/changes\/limit-credit-amount\//u, id);
  }
});
