import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { nextStep } from '../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS } from '../../docs/pages/sdlc-development/route-strip/steps.ts';
import { guideContent } from '../guides/guide-content.ts';
import { hebrewSharedDictionary } from '../i18n/hebrew/catalogs.ts';
import { navigationLabels, nextStepLabel, planNextSteps } from '../site/pages/page-next-step.ts';
import { checkLessonParts, checkLine, revisitLine } from './lesson-architecture-contract.ts';
import type { GuideShape } from './lesson-contract-common.ts';
import * as lessonTest from './lesson-test-support.ts';

const ARCHITECTURE = 'architecture';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const dictionaries = lessonTest.lessonDictionaries('guides/a1-architecture.html');

await test('the architecture lesson is one unnumbered route step between requirements and practical work', () => {
  lessonTest.assertLessonRouteNumbers(
    routeNumbers,
    'existing step numbers stay intact; the architecture lesson has no number',
  );
  assert.ok(!routeNumbers.some((entry) => /6[а-я]/u.test(entry[1] ?? '')));
  assert.deepEqual(
    courseNames.branches.map((branch) => [branch.id, branch.number, branch.of]),
    [
      ['4-new', '6а', '3-star'],
      ['4-legacy', '6б', '3-star'],
    ],
    'the two step 6 branches keep their numbers',
  );
  assert.equal(courseNames.guides[ARCHITECTURE].file, 'a1-architecture.html');
  assert.equal(nextStep(STEPS, ARCHITECTURE)?.id, 'delivery');
  assert.equal(nextStep(STEPS, '4-legacy')?.id, ARCHITECTURE);
  assert.equal(nextStep(STEPS, '4-new')?.id, ARCHITECTURE);
});

await test('the architecture lesson renders its long worked example and hero heading', async () => {
  const html = await lessonTest.renderLessonGuide(ARCHITECTURE);
  assert.match(html, /<header class="hero"><h1>Разработка\s+· Архитектура и дизайн<\/h1>/u);
  assert.match(html, /<div class="step-example step-example--long">/u);
});

await test('English and Hebrew examples and templates keep the complete ADR fields on separate lines', async () => {
  const html = await lessonTest.renderLessonGuide(ARCHITECTURE);
  const english = await lessonTest.renderEnglishLesson(ARCHITECTURE);
  const ru = lessonTest.fullPreBlocks(html);
  assert.equal(ru[0]!.split('\n').length, 37);
  assert.equal(ru[1]!.split('\n').length, 36);
  for (const locale of ['en', 'he'] as const) {
    const blocks = lessonTest.fullPreBlocks(
      lessonTest.translateLessonHtml(english, locale, dictionaries),
    );
    for (const index of ru.keys()) {
      const translated = blocks[index]!;
      const lines = translated.split('\n');
      const adr = lines.findIndex((line) => line.startsWith('### ADR-001: '));
      assert.ok(adr >= 0, `${locale}: ADR heading in block ${index}`);
      assert.equal(lines[adr + 1], 'Status: proposed', `${locale}: Status on its own line`);
      assert.ok(lines[adr + 2]!.startsWith('Context: '), `${locale}: Context on its own line`);
      assert.ok(lines[adr + 3]!.startsWith('Decision: '), `${locale}: Decision on its own line`);
      assert.ok(
        lines[adr + 4]!.startsWith('Consequences: '),
        `${locale}: Consequences on its own line`,
      );
      assert.ok(
        !lines[adr + 1]!.includes('Context:') &&
          !lines[adr + 2]!.includes('Decision:') &&
          !lines[adr + 3]!.includes('Consequences:'),
        `${locale}: ADR fields are not glued together`,
      );
    }
  }
});

await test('English and Hebrew texts carry the reviewed wording and direction', async () => {
  const english = await lessonTest.renderEnglishLesson(ARCHITECTURE);
  const localizedEn = lessonTest.translateLessonHtml(english, 'en', dictionaries);
  assert.doesNotMatch(localizedEn, /limits from the bank\s+limits from the bank|bank; external/iu);
  assert.match(localizedEn, /limits from the bank/u);
  assert.match(localizedEn, /system; external/u);
  assert.match(localizedEn, /verifiability/iu);
  assert.match(localizedEn, /there is one architectural decision/u);
  assert.doesNotMatch(
    localizedEn,
    /In\s+openspec\/[^<]*design\.md holds one architectural decision/u,
  );

  const localizedHe = lessonTest.translateLessonHtml(english, 'he', dictionaries);
  for (const bad of [
    'לא נגעו',
    'לפי רצון',
    'להעביר את העמוד',
    'Context: see Context',
    'הסטטוס ״מוצע״ קובע המחבר',
  ])
    assert.ok(!localizedHe.includes(bad), `Hebrew avoids «${bad}»`);
  for (const good of [
    'נותרו ללא שינוי',
    'אופציונלי',
    'לחבר את העמוד לשירות',
    'המחבר קובע את הסטטוס ״מוצע״',
    'אל תזינו',
    'ב\u2011design.md',
  ])
    assert.ok(localizedHe.includes(good), `Hebrew contains «${good}»`);
  assert.equal(
    lessonTest.findLessonTranslation('Before you start', hebrewSharedDictionary(process.cwd())),
    'לפני שמתחילים',
  );
  assert.ok(
    !Object.values(dictionaries.he).some((value) => value.includes('ב-design.md')),
    'the Hebrew preposition stays attached to the file name with a non-breaking hyphen',
  );
});

await test('the stage 03 maturity map points Practice to the new lesson', () => {
  const page = lessonTest.lessonMaturityPage('architecture-maturity-map.html');
  assert.match(
    page,
    /<a href="\.\/guides\/a1-architecture\.html">Практика: архитектура и дизайн →<\/a>/u,
  );
  assert.doesNotMatch(page, /guides\/s3-openspec\.html|Своего урока у этапа пока нет/u);
  assert.equal(
    lessonTest.russianLessonText('Practice: architecture and design →', 'shared'),
    'Практика: архитектура и дизайн →',
  );
  assert.ok(
    lessonTest.hasHebrewLessonTranslation(
      'Practice: architecture and design →',
      'architecture-maturity-map.html',
    ),
  );
});

await test('route strip, back/next navigation and next-step block pick the lesson from data', async () => {
  const strip = lessonTest.lessonStrip(ARCHITECTURE);
  assert.doesNotMatch(strip, /–7</u, 'the Development range is just step 7');

  const legacyFooter = {
    nextHref: '',
    nextText: '',
    extraLinks: [] as string[],
  };
  await lessonTest.renderLessonGuide('4-legacy', legacyFooter);
  assert.equal(legacyFooter.nextHref, 'a1-architecture.html');
  const deliveryStrip = lessonTest.lessonStrip('delivery');
  assert.match(deliveryStrip, /data-route-id="architecture"/u);
  assert.match(deliveryStrip, /course-route__edge--prev" href="a1-architecture\.html"/u);

  const map = lessonTest.lessonMaturityPage('architecture-maturity-map.html');
  assert.match(map, /href="\.\/guides\/a1-architecture\.html"/u);

  const plan = planNextSteps();
  const intentPage = plan.get(
    'guides/examples/credit-calculator-intents/intent-2-credit-limit.html',
  );
  assert.ok(intentPage, 'the linked requirement page is in the next-step plan');
  assert.equal(intentPage.referrer, '3-star', 'the first route step linking the page wins');
  assert.match(intentPage.href, /s4-product\.html$/u);
  assert.match(
    nextStepLabel(intentPage, navigationLabels('ru')).replaceAll('\u00a0', ' '),
    /^Продолжить: Шаг 5 · Контекст продукта →$/u,
  );

  const sharedHebrew = await import('node:fs/promises').then(({ readFile }) =>
    readFile('data/i18n/he/shared-03.json', 'utf8'),
  );
  assert.ok(sharedHebrew.includes('Development · Architecture and design'));
});

await test('sabotage catches a lost part and missing self-check lines in the example or template (negative control)', () => {
  const base = guideContent.stages[ARCHITECTURE];
  const cases: [string, (guide: GuideShape) => void][] = [
    ['goal', (guide) => (guide.summary = '')],
    ['example', (guide) => delete guide.steps[0]!.example],
    [
      'example check line',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(checkLine, '');
      },
    ],
    [
      'example criterion line',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          /^- Данные человека:.*\n/mu,
          '',
        );
      },
    ],
    [
      'example ADR heading',
      (guide) => {
        guide.steps[0]!.example!.content = guide.steps[0]!.example!.content.replace(
          /^### ADR-001: .*\n/mu,
          '',
        );
      },
    ],
    ['template', (guide) => (guide.steps[0]!.examples = [])],
    [
      'template ADR heading',
      (guide) => {
        guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
          /^### ADR-001: .*\n/mu,
          '',
        );
      },
    ],
    [
      'template ADR glued into one line',
      (guide) => {
        guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
          /^Status: proposed\nContext: (.+)\nDecision: (.+)\nConsequences: (.+)$/mu,
          'Status: proposed Context: $1. Decision: $2. Consequences: $3.',
        );
      },
    ],
    [
      'template revisit line',
      (guide) => {
        guide.steps[0]!.examples![0]!.content = guide.steps[0]!.examples![0]!.content.replace(
          revisitLine,
          '',
        );
      },
    ],
    ['task', (guide) => (guide.steps[0]!.actions = [])],
    ['self-check', (guide) => (guide.check = guide.check.slice(0, 2))],
    ['worked answer', (guide) => (guide.checkAnswer = '')],
    ['result file', (guide) => (guide.output = 'done')],
  ];
  lessonTest.assertSabotageRejected(base, cases, checkLessonParts);
});
