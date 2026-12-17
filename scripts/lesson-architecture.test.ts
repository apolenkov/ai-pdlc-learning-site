import assert from 'node:assert/strict';
import test from 'node:test';

import courseNames from '../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { renderStrip, STEPS } from '../docs/pages/sdlc-development/route-strip/strip.ts';
import { routeState } from '../docs/pages/sdlc-development/route-strip/model.ts';
import { findTranslation } from './i18n/core.ts';
import { loadEnglishDictionary } from './i18n/html.ts';
import { hebrewDictionary } from './i18n/hebrew/catalogs.ts';
import { planNextSteps } from './page-next-step.ts';
import { renderStageMaturityPages } from './stage-maturity-pages.ts';
import { renderGuide } from './learner-guide-test-support.ts';
import { guideContent } from './guide-content.ts';

const ARCHITECTURE = 'architecture';
const designFile = 'openspec/changes/limit-credit-amount/design.md';
const routeNumbers = courseNames.route.map((step) => [step.id, step.number]);

const checkLessonParts = (guide: {
  summary: string;
  output: string;
  check: string[];
  checkAnswer?: string;
  steps: {
    example?: { content: string; label: string };
    examples?: { content: string }[];
    actions: string[];
  }[];
}): void => {
  assert.ok(guide.summary.trim(), 'goal: summary is present');
  assert.ok(guide.output.includes(designFile), 'result: concrete file name is named');
  assert.equal(guide.steps.length, 1, 'lesson has one route step and one learning step');
  const step = guide.steps[0]!;
  assert.ok(step.example, 'example: the design.md example is present');
  assert.match(step.example.label, /Пример/u);
  assert.match(step.example.content, /## Context/u);
  assert.match(step.example.content, /Вариант А/u);
  assert.match(step.example.content, /Вариант Б/u);
  assert.match(step.example.content, /Критерии:/u);
  assert.match(step.example.content, /### ADR/u);
  assert.match(step.example.content, /Status: proposed/u);
  assert.match(step.example.content, /Consequences:/u);
  assert.match(step.example.content, /## Goals \/ Non-Goals/u);
  assert.match(step.example.content, /## Decisions/u);
  assert.match(step.example.content, /## Risks \/ Trade-offs/u);
  assert.match(step.example.content, /## Migration Plan/u);
  assert.match(step.example.content, /## Open Questions/u);
  assert.ok(step.examples?.length, 'task: the ready template is present');
  assert.match(step.examples[0]!.content, /# Design: limit-credit-amount/u);
  assert.match(step.examples[0]!.content, /## Context/u);
  assert.match(step.examples[0]!.content, /### ADR/u);
  assert.ok(
    step.actions.some((action) =>
      action.includes('npm exec openspec -- instructions design --change limit-credit-amount'),
    ),
    'task: one command is given',
  );
  assert.ok(
    step.actions.some((action) => /Решите сами/u.test(action) && /Модель \(ИИ\)/u.test(action)),
    'task: human decision and AI draft are separated',
  );
  assert.ok(guide.check.length >= 4 && guide.check.length <= 6, 'self-check: 4–6 items');
  assert.ok(guide.checkAnswer?.trim(), 'self-check: worked answer is present');
};

await test('the architecture lesson is one route step between requirements and the development practicum', () => {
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
      [ARCHITECTURE, '6в'],
      ['delivery', '7'],
      ['i1', '1'],
      ['i2', '2'],
      ['i3', '3'],
      ['i4', '4'],
    ],
    'existing step numbers stay intact; the new lesson follows 6b and precedes step 7',
  );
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
  assert.match(html, /<header class="hero"><h1>Шаг\s+6в\s+· Архитектура и дизайн<\/h1>/u);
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

await test('the five parts are present in Russian, English and Hebrew', async () => {
  const html = await renderGuide(ARCHITECTURE);
  const dictionaries = {
    en: loadEnglishDictionary([
      'practice-a1-architecture-01',
      'practice-a1-architecture-02',
      'shared-ui',
    ]),
    he: hebrewDictionary('guides/a1-architecture.html', process.cwd()),
  };
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    const translate = (await import('./i18n/html.ts')).translateHtml;
    const localized = translate(html, locale, dictionary);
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
    assert.ok(
      findTranslation(
        locale === 'he' ? 'Шаг 6в · Архитектура и дизайн' : 'Шаг 6в · Архитектура и дизайн',
        dictionary,
      ),
      `${locale}: route label is translated`,
    );
  }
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
  const deliveryStrip = renderStrip(STEPS, routeState(STEPS, 'delivery', new Set()), 'delivery');
  assert.match(deliveryStrip, /data-route-id="architecture"/u);
  assert.match(deliveryStrip, /course-route__edge--prev" href="a1-architecture\.html"/u);

  const map = renderStageMaturityPages().find(
    (entry) => entry.path === 'architecture-maturity-map.html',
  )!.content;
  assert.match(map, /href="\.\/guides\/a1-architecture\.html"/u);

  const nextStep = planNextSteps().get('guides/examples/credit-calculator-intents/README.html');
  assert.ok(nextStep);
  assert.equal(nextStep.referrer, ARCHITECTURE);
  assert.match(nextStep.href, /a1-architecture\.html$/u);

  const nextStepCatalog = await import('node:fs/promises').then(({ readFile }) =>
    readFile('scripts/i18n/hebrew/catalogs/shared-03.json', 'utf8'),
  );
  assert.ok(nextStepCatalog.includes('Шаг 6в · Архитектура и дизайн'));
});

await test('the sabotage check catches a lesson that loses a part (negative control)', () => {
  const source = structuredClone(guideContent.stages[ARCHITECTURE]);
  for (const [name, mutate] of [
    ['goal', (guide: typeof source) => (guide.summary = '')],
    ['example', (guide: typeof source) => delete guide.steps[0]!.example],
    ['template', (guide: typeof source) => (guide.steps[0]!.examples = [])],
    ['task', (guide: typeof source) => (guide.steps[0]!.actions = [])],
    ['self-check', (guide: typeof source) => (guide.check = guide.check.slice(0, 2))],
    ['worked answer', (guide: typeof source) => (guide.checkAnswer = '')],
    ['result file', (guide: typeof source) => (guide.output = 'done')],
  ] as const) {
    const broken = structuredClone(source);
    mutate(broken);
    assert.throws(() => checkLessonParts(broken), assert.AssertionError, name);
  }
});
