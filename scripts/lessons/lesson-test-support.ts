import assert from 'node:assert/strict';

import { routeState } from '../../docs/pages/sdlc-development/route-strip/model.ts';
import { nextStep } from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { renderStrip, STEPS } from '../../docs/pages/sdlc-development/route-strip/strip.ts';
import { renderGuide } from '../guides/learner-guide/learner-guide-test-support.ts';
import { findTranslation } from '../i18n/core.ts';
import { loadCatalog } from '../i18n/edition/catalogs.ts';
import { importEnglishEdition } from '../i18n/edition/english.ts';
import { hebrewDictionary } from '../i18n/hebrew/catalogs.ts';
import { translateHtml } from '../i18n/html.ts';
import { withoutTags } from '../lib/html-text.ts';
import { readPageSource } from '../site/build/pages/page-parts.ts';
import { renderStageMaturityPages } from '../site/pages/course/stage-maturity-pages.ts';
import {
  assertClosedWorkedAnswer,
  fullPreBlocks,
  type GuideShape,
} from './lesson-contract-common.ts';

export { fullPreBlocks };

export const lessonSteps = STEPS;

/** The lesson after this one on the analysis path; nothing after the last one. */
export const nextLessonId = (id: string): string | undefined => nextStep(STEPS, id)?.id;

export interface LessonDictionaries {
  ru: Readonly<Record<string, string>>;
  he: Readonly<Record<string, string>>;
}

/** Russian and Hebrew dictionaries of one guide page, keyed by the English text of the source. */
export const lessonDictionaries = (page: string): LessonDictionaries => ({
  ru: loadCatalog(process.cwd(), 'ru', page.replace(/\.html$/u, '').replaceAll('/', '-')),
  he: hebrewDictionary(page, process.cwd()),
});

/** The guide page in English, as its source has it. */
export const renderEnglishLesson = async (stageId: string): Promise<string> => {
  const support = await importEnglishEdition<
    typeof import('../guides/learner-guide/learner-guide-test-support.ts')
  >(new URL('../guides/learner-guide/learner-guide-test-support.ts', import.meta.url).href);
  return support.renderGuide(stageId);
};

/** The English lesson content, for the texts a rendered page does not show on their own. */
export const englishGuideContent = async (): Promise<
  typeof import('../guides/guide-content.ts').guideContent
> =>
  (
    await importEnglishEdition<typeof import('../guides/guide-content.ts')>(
      new URL('../guides/guide-content.ts', import.meta.url).href,
    )
  ).guideContent;

/** The English guide page in the requested language: itself, or with its Hebrew dictionary. */
export const translateLessonHtml = (
  english: string,
  locale: 'en' | 'he',
  dictionaries: LessonDictionaries,
): string => (locale === 'en' ? english : translateHtml(english, locale, dictionaries.he));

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
    assert.throws(
      () => {
        check(broken);
      },
      assert.AssertionError,
      name,
    );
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
  ['delivery', ''],
  ['testing', ''],
  ['release', ''],
  ['observation', ''],
  ['i1', '1'],
  ['i2', '2'],
  ['i3', '3'],
  ['i4', '4'],
];

/** The final route keeps the analysis step numbers; every lesson of a one-lesson stage has none. */
export const assertLessonRouteNumbers = (
  routeNumbers: readonly (readonly string[])[],
  message: string,
): void => {
  assert.deepEqual(routeNumbers, expectedLessonRouteNumbers, message);
  assert.equal(
    Math.max(...routeNumbers.map(([, number]) => Number.parseInt(number ?? '', 10) || 0)),
    5,
    'the plain step numbers end at five; step six is the branch pair',
  );
};

export const lessonStrip = (stageId: string): string =>
  renderStrip(STEPS, routeState(STEPS, stageId, new Set()), stageId);

export const renderLessonGuide = (
  stageId: string,
  footer?: Parameters<typeof renderGuide>[2],
): Promise<string> => renderGuide(stageId, undefined, footer);

/** The label of a route step without a number, as the English page writes it. */
export const englishRouteLabel = async (stageId: string): Promise<string> => {
  const { STEPS: steps } = await importEnglishEdition<
    typeof import('../../docs/pages/sdlc-development/route-strip/strip.ts')
  >(new URL('../../docs/pages/sdlc-development/route-strip/strip.ts', import.meta.url).href);
  const { routeLabel } = await importEnglishEdition<
    typeof import('../../docs/pages/sdlc-development/guides/renderer/common.ts')
  >(new URL('../../docs/pages/sdlc-development/guides/renderer/common.ts', import.meta.url).href);
  const step = steps.find((item) => item.id === stageId);
  assert.ok(step);
  return routeLabel(step).replaceAll('\u00a0', ' ');
};

export const findLessonTranslation = (
  text: string,
  dictionary: Readonly<Record<string, string>>,
): string | undefined => findTranslation(text, dictionary);

const lessonMaturityPage = (path: string): string => {
  const page = renderStageMaturityPages().find((entry) => entry.path === path);
  assert.ok(page);
  return page.content;
};

/** The switch of the stage leads from the map to the lesson: the map itself has no link and no note. */
export const assertMapLeavesLinksToSwitch = (path: string): void => {
  const page = lessonMaturityPage(path);
  const menu = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(page)?.[0];
  assert.ok(menu, `${path}: the shared menu`);
  assert.doesNotMatch(
    page.replace(menu, ''),
    /<a\b[^>]*href="[^"]*\.html|stage-maturity__note|Своего урока у этапа пока нет/u,
    path,
  );
};

/** The Russian text of an English phrase in one catalog. */
export const russianLessonText = (text: string, catalog: string): string | undefined =>
  findTranslation(text, loadCatalog(process.cwd(), 'ru', catalog));

export const hasHebrewLessonTranslation = (text: string, page: string) =>
  Boolean(findTranslation(text, hebrewDictionary(page, process.cwd())));

export const homeStage = async (index: number): Promise<string> => {
  const first = await readPageSource('docs/pages/sdlc-development/index.html');
  const mark = `<span class="stage__mark" aria-hidden="true">${index + 1}</span>`;
  const stages = first.matchAll(/<li class="stage">([^]*?)<\/li>/gu);
  return [...stages].find(([, stage]) => stage!.includes(mark))?.[1] ?? '';
};

/** The two named links of a stage card; the number and the name repeat the first of them. */
export const homeStageLinks = (stage: string): (string | undefined)[][] => {
  const links = /<p class="stage__links">([\s\S]*?)<\/p>/u.exec(stage)?.[1] ?? '';
  return [...links.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)].map(
    ([, href, text]) => [href, withoutTags(text!).trim()],
  );
};

/** Five-part lesson page: example and template blocks, one figure, self-check and result file. */
export const assertRenderedLessonPage = (
  html: string,
  resultFile: string,
  options: { figure?: boolean } = {},
): void => {
  assert.equal((html.match(/<div class="step-example/gu) ?? []).length, 2);
  assert.match(html, /<ol class="step-actions">/u);
  if (options.figure !== false) {
    assert.equal(
      (html.match(/<figure class="course-figure /gu) ?? []).length,
      1,
      'one figure only',
    );
    assert.match(html, /<figcaption>Пример:/u, 'the figure caption starts with Example');
  }
  const check = /<section class="card"><h2 id="lesson-check">[\s\S]*?<\/section>/u.exec(html)?.[0];
  assert.ok(check, 'the self-check section is rendered');
  assert.equal(
    (/<ul class="check">[\s\S]*?<\/ul>/u.exec(check)?.[0]?.match(/<li\b/gu) ?? []).length,
    5,
  );
  assertClosedWorkedAnswer(check);
  assert.ok(check.includes(resultFile), 'the student result names the concrete file');
};

/** Heading of a rendered or translated lesson page matches the expected wording. */
export const assertLessonHeading = (html: string, expected: RegExp, message: string): void => {
  assert.match(/<h1>[\s\S]*?<\/h1>/u.exec(html)?.[0] ?? '', expected, message);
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
    (/<ul class="check">[\s\S]*?<\/ul>/u.exec(localized)?.[0]?.match(/<li\b/gu) ?? []).length,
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
  const figure = /<figure class="course-figure [\s\S]*?<\/figure>/u.exec(localized)?.[0] ?? '';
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
