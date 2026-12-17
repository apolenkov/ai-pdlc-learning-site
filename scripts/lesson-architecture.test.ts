import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { renderStrip, STEPS } from '../docs/pages/sdlc-development/route-strip/strip.ts';
import { routeState } from '../docs/pages/sdlc-development/route-strip/model.ts';
import { routeStepLabelFor } from '../docs/pages/sdlc-development/route-strip/locale.ts';
import { findTranslation } from './i18n/core.ts';
import { loadEnglishDictionary, translateHtml } from './i18n/html.ts';
import { hebrewDictionary, hebrewSharedDictionary } from './i18n/hebrew/catalogs.ts';
import { planNextSteps } from './page-next-step.ts';
import { renderStageMaturityPages } from './stage-maturity-pages.ts';
import { renderGuide } from './learner-guide-test-support.ts';
import { guideContent } from './guide-content.ts';
import {
  checkLessonParts,
  checkLine,
  designFile,
  revisitLine,
  type GuideShape,
} from './lesson-architecture-contract.ts';

const ARCHITECTURE = 'architecture';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);
const decodeHtml = (value: string): string =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&');

const fullPreBlocks = (html: string): string[] =>
  [
    ...html.matchAll(
      /<pre tabindex="0" data-i18n-pre="template"><code>([\s\S]*?)<\/code><\/pre>/gu,
    ),
  ].map((match) => decodeHtml(match[1]!));

await test('the architecture lesson is one unnumbered route step between requirements and practical work', () => {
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
      [ARCHITECTURE, ''],
      ['delivery', '7'],
      ['i1', '1'],
      ['i2', '2'],
      ['i3', '3'],
      ['i4', '4'],
    ],
    'existing step numbers stay intact; the architecture lesson has no number',
  );
  assert.equal(
    Math.max(...courseNames.route.map((step) => Number.parseInt(step.number, 10) || 0)),
    7,
    'the course still has seven numbered steps',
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
  assert.equal(courseNames.guides[ARCHITECTURE]?.file, 'a1-architecture.html');
  assert.equal(guideContent.stages[ARCHITECTURE]?.next, 'delivery');
  assert.equal(guideContent.stages['4-legacy']?.next, ARCHITECTURE);
  assert.equal(guideContent.stages['4-new']?.next, ARCHITECTURE);
});

await test('the lesson has exactly five parts: goal, example, task, self-check, student result', async () => {
  const guide = guideContent.stages[ARCHITECTURE];
  checkLessonParts(guide);
  const html = await renderGuide(ARCHITECTURE);
  assert.match(html, /<header class="hero"><h1>Разработка\s+· Архитектура и дизайн<\/h1>/u);
  assert.doesNotMatch(html, /6в/u);
  assert.match(html, /<div class="step-example step-example--long">/u);
  assert.equal((html.match(/<div class="step-example/gu) ?? []).length, 2);
  assert.match(html, /<ol class="step-actions">/u);
  const check = html.match(/<section class="card"><h2 id="lesson-check">[\s\S]*?<\/section>/u)?.[0];
  assert.ok(check, 'the self-check section is rendered');
  assert.equal(
    (check.match(/<ul class="check">[\s\S]*?<\/ul>/u)?.[0]?.match(/<li>/gu) ?? []).length,
    5,
  );
  assert.match(
    check,
    /<details class="beginner-extra beginner-extra--secondary check-answer"><summary>Разобранный ответ<\/summary>/u,
  );
  assert.doesNotMatch(check.match(/check-answer[^>]*>/u)?.[0] ?? '', /\sopen(?:\s|=|>)/u);
  assert.ok(check.includes(designFile), 'the student result names the concrete file');
  const visibleProse = html
    .replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ')
    .replace(/<(script|style|pre|code)\b[^>]*>[\s\S]*?<\/\1>/giu, ' ')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/&[a-z]+;/giu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  const words = visibleProse.split(' ').filter(Boolean).length;
  assert.ok(words <= 900, `visible prose is ${words} words, limit is 900`);
  assert.ok(Math.ceil(words / 180) + 10 <= 45, 'reading and task fit within 45 minutes');
});

await test('the five parts are present in Russian, English and Hebrew; the unnumbered lesson is labelled by the Development group', async () => {
  const html = await renderGuide(ARCHITECTURE);
  const dictionaries = {
    en: loadEnglishDictionary([
      'practice-a1-architecture-01',
      'practice-a1-architecture-02',
      'shared-ui',
    ]),
    he: hebrewDictionary('guides/a1-architecture.html', process.cwd()),
  };
  assert.equal(
    routeStepLabelFor({ number: '', group: 'after', title: 'Архитектура и дизайн' }, 'en'),
    'Development · Architecture and design',
  );
  assert.equal(
    findTranslation('Разработка · Архитектура и дизайн', dictionaries.en),
    'Development · Architecture and design',
  );
  assert.equal(
    findTranslation('Разработка · Архитектура и дизайн', dictionaries.he),
    'פיתוח · ארכיטקטורה ותכן',
  );
  const expectedHeadings = {
    ru: '<h1>Разработка · Архитектура и дизайн</h1>',
    en: '<h1>Development · Architecture and design</h1>',
    he: '<h1>פיתוח · ארכיטקטורה ותכן</h1>',
  } as const;
  assert.ok(html.includes(expectedHeadings.ru), 'ru heading');
  for (const locale of ['en', 'he'] as const) {
    const dictionary = dictionaries[locale];
    const localized = translateHtml(html, locale, dictionary);
    assert.ok(localized.includes(expectedHeadings[locale]), `${locale}: heading`);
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
    assert.ok(localized.includes(designFile), `${locale}: student result file`);
    const text = localized.replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ').replace(/<[^>]+>/gu, ' ');
    assert.doesNotMatch(text, /[\u0400-\u04ff]/u, `${locale}: untranslated Russian text`);
    assert.doesNotMatch(localized, /6в/u, `${locale}: old step number is gone`);
  }
});

await test('English and Hebrew examples and templates keep the Russian line breaks and complete ADR fields', async () => {
  const html = await renderGuide(ARCHITECTURE);
  const ru = fullPreBlocks(html);
  assert.equal(ru.length, 2, 'the example and template full blocks are rendered');
  assert.equal(ru[0]!.split('\n').length, 36);
  assert.equal(ru[1]!.split('\n').length, 35);
  const dictionaries = {
    en: loadEnglishDictionary([
      'practice-a1-architecture-01',
      'practice-a1-architecture-02',
      'shared-ui',
    ]),
    he: hebrewDictionary('guides/a1-architecture.html', process.cwd()),
  };
  for (const locale of ['en', 'he'] as const) {
    const dictionary = dictionaries[locale];
    const blocks = fullPreBlocks(translateHtml(html, locale, dictionary));
    assert.equal(blocks.length, 2, `${locale}: both full blocks`);
    for (const [index, source] of ru.entries()) {
      const translated = blocks[index]!;
      const sourceLines = source.split('\n');
      const lines = translated.split('\n');
      assert.equal(lines.length, sourceLines.length, `${locale}: line count of block ${index}`);
      assert.deepEqual(
        lines.map((line) => line === ''),
        sourceLines.map((line) => line === ''),
        `${locale}: blank line positions of block ${index}`,
      );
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
  const html = await renderGuide(ARCHITECTURE);
  const en = loadEnglishDictionary([
    'practice-a1-architecture-01',
    'practice-a1-architecture-02',
    'shared-ui',
  ]);
  const he = hebrewDictionary('guides/a1-architecture.html', process.cwd());
  const localizedEn = translateHtml(html, 'en', en);
  assert.doesNotMatch(localizedEn, /limits from the bank\s+limits from the bank|bank; external/iu);
  assert.match(localizedEn, /limits from the bank/u);
  assert.match(localizedEn, /system; external/u);
  assert.match(localizedEn, /verifiability/iu);
  assert.match(localizedEn, /there is one architectural decision/u);
  assert.doesNotMatch(
    localizedEn,
    /In\s+openspec\/[^<]*design\.md holds one architectural decision/u,
  );

  const localizedHe = translateHtml(html, 'he', he);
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
    findTranslation('Перед началом', hebrewSharedDictionary(process.cwd())),
    'לפני שמתחילים',
  );
  assert.ok(
    !Object.values(he).some((value) => value.includes('ב-design.md')),
    'the Hebrew preposition stays attached to the file name with a non-breaking hyphen',
  );
});

await test('the stage 03 maturity map points Practice to the new lesson', () => {
  const page = renderStageMaturityPages().find(
    (entry) => entry.path === 'architecture-maturity-map.html',
  );
  assert.ok(page);
  assert.match(
    page.content,
    /<a href="\.\/guides\/a1-architecture\.html">Практика: архитектура и дизайн →<\/a>/u,
  );
  assert.doesNotMatch(page.content, /guides\/s3-openspec\.html|Своего урока у этапа пока нет/u);
  assert.ok(
    findTranslation('Практика: архитектура и дизайн →', loadEnglishDictionary(['top-maturity-02'])),
  );
  assert.ok(
    findTranslation(
      'Практика: архитектура и дизайн →',
      hebrewDictionary('architecture-maturity-map.html', process.cwd()),
    ),
  );
});

await test('route strip, back/next navigation, lesson list and next-step block pick the lesson from data', async () => {
  const strip = renderStrip(STEPS, routeState(STEPS, ARCHITECTURE, new Set()), ARCHITECTURE);
  assert.match(strip, /course-route__edge--prev" href="s4-product\.html"/u);
  assert.match(strip, /course-route__edge--next" href="d1-delivery\.html"/u);
  assert.match(strip, /course-route__dot" href="a1-architecture\.html"[^>]*aria-current="step"/u);
  assert.match(strip, /data-route-id="architecture"/u);
  const architectureDot = strip.match(/<li data-route-id="architecture"[\s\S]*?<\/li>/u)?.[0];
  assert.ok(architectureDot, 'architecture dot is in the strip');
  assert.match(architectureDot, /course-route__prep/u, 'own icon instead of a number');
  assert.doesNotMatch(architectureDot, /course-route__number|6в/u);
  assert.match(strip, /Разработка\s+· Архитектура и дизайн/u);
  assert.doesNotMatch(strip, /–7</u, 'the Development range is just step 7');

  const legacyFooter = {
    nextHref: '',
    nextText: '',
    extraLinks: [] as string[],
  };
  await renderGuide('4-legacy', undefined, undefined, legacyFooter);
  assert.equal(legacyFooter.nextHref, 'a1-architecture.html');
  const architectureFooter = { nextHref: '', nextText: '', extraLinks: [] as string[] };
  await renderGuide(ARCHITECTURE, undefined, undefined, architectureFooter);
  assert.equal(architectureFooter.nextHref, 'd1-delivery.html');
  assert.match(
    architectureFooter.nextText.replaceAll('\u00a0', ' '),
    /^7 · Практика разработки по согласованным требованиям →$/u,
  );
  const deliveryStrip = renderStrip(STEPS, routeState(STEPS, 'delivery', new Set()), 'delivery');
  assert.match(deliveryStrip, /data-route-id="architecture"/u);
  assert.match(deliveryStrip, /course-route__edge--prev" href="a1-architecture\.html"/u);

  const map = renderStageMaturityPages().find(
    (entry) => entry.path === 'architecture-maturity-map.html',
  )!.content;
  assert.match(map, /href="\.\/guides\/a1-architecture\.html"/u);

  const plan = planNextSteps();
  const intentPage = plan.get(
    'guides/examples/credit-calculator-intents/intent-2-credit-limit.html',
  );
  assert.ok(intentPage, 'the linked requirement page is in the next-step plan');
  assert.equal(intentPage.referrer, '3-star', 'the first route step linking the page wins');
  assert.match(intentPage.href, /s4-product\.html$/u);
  assert.match(intentPage.labels.en, /^Continue: Step 5 · Product context →$/u);

  const sharedHebrew = await import('node:fs/promises').then(({ readFile }) =>
    readFile('scripts/i18n/hebrew/catalogs/shared-03.json', 'utf8'),
  );
  assert.ok(sharedHebrew.includes('Разработка · Архитектура и дизайн'));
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
  for (const [name, mutate] of cases) {
    const broken = structuredClone(base) as GuideShape;
    mutate(broken);
    assert.throws(() => checkLessonParts(broken), assert.AssertionError, name);
  }
});
