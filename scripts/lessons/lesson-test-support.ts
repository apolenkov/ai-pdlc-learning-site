import assert from 'node:assert/strict';

import { renderStrip, STEPS } from '../../docs/pages/sdlc-development/route-strip/strip.ts';
import { routeState } from '../../docs/pages/sdlc-development/route-strip/model.ts';
import { routeStepLabelFor } from '../../docs/pages/sdlc-development/route-strip/locale.ts';
import { findTranslation } from '../i18n/core.ts';
import { withoutTags } from '../lib/html-text.ts';
import { loadEnglishDictionary, translateHtml } from '../i18n/html.ts';
import { hebrewDictionary } from '../i18n/hebrew/catalogs.ts';
import { renderGuide } from '../guides/learner-guide-test-support.ts';
import {
  assertClosedWorkedAnswer,
  fullPreBlocks,
  type GuideShape,
} from './lesson-contract-common.ts';
import { readPageSource } from '../site/build/page-parts.ts';
import { renderStageMaturityPages } from '../site/pages/stage-maturity-pages.ts';

export { fullPreBlocks };

export const lessonSteps = STEPS;

export type LessonDictionaries = {
  en: Readonly<Record<string, string>>;
  he: Readonly<Record<string, string>>;
};

/** English and Hebrew dictionaries of one guide page, exactly as the build loads them. */
export const lessonDictionaries = (
  page: string,
  catalogs: readonly string[],
): LessonDictionaries => ({
  en: loadEnglishDictionary([...catalogs, 'shared-ui']),
  he: hebrewDictionary(page, process.cwd()),
});

/** Render the guide page in the requested language with its page dictionary. */
export const translateLessonHtml = (
  html: string,
  locale: 'en' | 'he',
  dictionaries: LessonDictionaries,
): string => translateHtml(html, locale, dictionaries[locale]);

export type SabotageCase = [name: string, mutate: (guide: GuideShape) => void];

/** Every mutation of the lesson source must be rejected by its contract check. */
export const assertSabotageRejected = (
  base: GuideShape,
  cases: readonly SabotageCase[],
  check: (guide: GuideShape) => void,
): void => {
  for (const [name, mutate] of cases) {
    const broken = structuredClone(base);
    mutate(broken);
    assert.throws(() => check(broken), assert.AssertionError, name);
  }
};

const expectedLessonRouteNumbers = [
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
  ['observation', ''],
  ['i1', '1'],
  ['i2', '2'],
  ['i3', '3'],
  ['i4', '4'],
];

/** The final route keeps existing step numbers and all four unnumbered stage lessons. */
export const assertLessonRouteNumbers = (
  routeNumbers: readonly (readonly string[])[],
  message: string,
): void => {
  assert.deepEqual(routeNumbers, expectedLessonRouteNumbers, message);
  assert.equal(
    Math.max(...routeNumbers.map(([, number]) => Number.parseInt(number ?? '', 10) || 0)),
    7,
    'the course still has seven numbered steps',
  );
};

export const lessonStrip = (stageId: string): string =>
  renderStrip(STEPS, routeState(STEPS, stageId, new Set()), stageId);

export const renderLessonGuide = (
  stageId: string,
  footer?: Parameters<typeof renderGuide>[3],
): Promise<string> => renderGuide(stageId, undefined, undefined, footer);

export const lessonRouteLabel = (
  step: Parameters<typeof routeStepLabelFor>[0],
  locale: Parameters<typeof routeStepLabelFor>[1],
): string => routeStepLabelFor(step, locale);

export const findLessonTranslation = (
  text: string,
  dictionary: Readonly<Record<string, string>>,
): string | undefined => findTranslation(text, dictionary);

export const lessonMaturityPage = (path: string): string => {
  const page = renderStageMaturityPages().find((entry) => entry.path === path);
  assert.ok(page);
  return page.content;
};

export const hasEnglishLessonTranslation = (text: string, catalogs: readonly string[]) =>
  Boolean(findTranslation(text, loadEnglishDictionary(catalogs)));

export const hasHebrewLessonTranslation = (text: string, page: string) =>
  Boolean(findTranslation(text, hebrewDictionary(page, process.cwd())));

export const homeStage = async (index: number): Promise<string> => {
  const first = await readPageSource('docs/pages/sdlc-development/index.html');
  return first.slice(
    first.indexOf(`style="--i: ${index}"`),
    first.indexOf(`style="--i: ${index + 1}"`),
  );
};

export const homeStageLinks = (stage: string): (string | undefined)[][] =>
  [...stage.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)].map(([, href, text]) => [
    href,
    withoutTags(text!).trim(),
  ]);

/** Five-part lesson page: example and template blocks, one figure, self-check and result file. */
export const assertRenderedLessonPage = (html: string, resultFile: string): void => {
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
  assert.ok(check.includes(resultFile), 'the student result names the concrete file');
};

/** Heading of a rendered or translated lesson page matches the expected wording. */
export const assertLessonHeading = (html: string, expected: RegExp, message: string): void => {
  assert.match(html.match(/<h1>[\s\S]*?<\/h1>/u)?.[0] ?? '', expected, message);
};

/** Localized lesson page keeps the five-part frame and names the concrete result file. */
export const assertLocalizedLessonFrame = (
  localized: string,
  locale: string,
  resultFile: string,
): void => {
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
  assert.ok(localized.includes(resultFile), `${locale}: student result file`);
};

/** Hebrew lesson figure with Hebrew-first labels and an optional extra check for each label. */
export const hebrewLessonFigure = (localized: string): string => {
  const figure = localized.match(/<figure class="course-figure [\s\S]*?<\/figure>/u)?.[0] ?? '';
  assert.ok(figure, 'the figure is rendered');
  return figure;
};

export const assertHebrewFigureLabels = (figure: string, check?: (text: string) => void): void => {
  for (const [, label] of figure.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gu)) {
    const text = label!.trim();
    const first = [...text][0] ?? '';
    if (/[\u05d0-\u05ea]/u.test(text) && /^[A-Za-z0-9]/u.test(first))
      assert.fail(`Hebrew figure label starts with Latin or a number: ${text}`);
    check?.(text);
  }
};
