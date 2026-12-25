import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { routeState } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { renderStrip, STEPS } from '../../../docs/pages/sdlc-development/route-strip/strip.ts';
import type { LearnerStep } from '../../learner-guide-types.ts';
import { withoutTags } from '../../lib/html-text.ts';
import { type LearnerGuides, visibleStepText } from '../contract/learner-guide-contract.ts';
import { loadGuides, renderedStepHtml, renderGuide } from './learner-guide-test-support.ts';

/** A rendered step block that the page must contain; a missing block fails the test. */
const blockOf = (html: string, number: number, label: string): string => {
  const block = renderedStepHtml(html, number);
  assert.ok(block, `${label}: step ${number} renders`);
  return block;
};

const figureHtml = (step: LearnerStep | undefined, label: string): string => {
  assert.ok(step, `${label}: the step exists`);
  assert.ok(step.figure, `${label}: the step has its figure`);
  return step.figure.html;
};

const exampleContent = (step: LearnerStep | undefined, label: string): string => {
  assert.ok(step, `${label}: the step exists`);
  assert.ok(step.example, `${label}: the step has its example`);
  return step.example.content;
};

const railFor = (id: string): string => renderStrip(STEPS, routeState(STEPS, id, new Set()), id);

await test('the SDD and OpenSpec guide renders six sections with results and no practice or developer handoff', async () => {
  const html = await renderGuide('sdd');
  assert.equal(
    (html.match(/<li id="step-\d{2}">/gu) ?? []).length,
    6,
    'sdd: the preparation guide must render its six sequential sections',
  );
  for (const number of [1, 2, 3, 4, 5, 6]) {
    const block = renderedStepHtml(html, number);
    assert.ok(block, `sdd: section ${number} is missing`);
    assert.ok(
      block.includes('<p class="step-result">'),
      `sdd: section ${number} must show its required result`,
    );
  }
  assert.doesNotMatch(
    html,
    /id="implementation"/u,
    'sdd: the preparation guide has no developer handoff',
  );
  assert.match(
    html,
    /href="s3-openspec\.html">шаге 3 «Изменение в OpenSpec»/u,
    'sdd: points at the step 3 practice',
  );
  assert.match(html, /Презентация целиком \(7 слайдов\)/u, 'sdd: links the full deck');
  assert.match(html, /p1-zachem\.html#step-05/u, 'sdd: lifecycle is linked, not retold');
  assert.doesNotMatch(html, /<img\b/u, 'sdd: the concept page ships no fabricated captures');
});

await test('the OpenSpec artifact map shows authors and readers before optional details', async () => {
  const html = await renderGuide('sdd');
  const map = renderedStepHtml(html, 2);
  assert.ok(map, 'sdd: artifact map is missing');
  const visible = map.split('<details')[0] ?? '';
  assert.match(
    visible,
    /proposal\.md[\s\S]*автор изменения[\s\S]*перед согласованием[\s\S]*ревью[\s\S]*техлид/iu,
  );
  assert.match(visible, /specs\/[\s\S]*аналитик[\s\S]*до реализации[\s\S]*ревью[\s\S]*техлид/iu);
  assert.match(
    visible,
    /tasks\.md[\s\S]*владелец решения[\s\S]*принимает сделанное/iu,
    'acceptance goes to the decision owner, not a nameless acceptor',
  );
  assert.doesNotMatch(visible, /Рецензент|Принимающий/u, 'no nameless roles in the file map');
  assert.match(
    visible,
    /design\.md[\s\S]*Архитектор[\s\S]*перед кодом[\s\S]*черновик может готовить модель/iu,
  );
  assert.match(visible, /tasks\.md[\s\S]*исполнитель[\s\S]*после проверки/iu);
});

await test('block 0 intent step has a third level for the reviewer and a five-point readiness list', async () => {
  const html = await renderGuide('0');
  const step = blockOf(html, 4, '0');
  const reviewer = [
    ...step.matchAll(
      /<details name="level-4" class="beginner-extra beginner-extra--secondary step-level step-level--reviewer"><summary>Если вы проверяете чужой замысел<\/summary>([\s\S]*?)<\/details>/gu,
    ),
  ];
  assert.equal(reviewer.length, 1, 'one closed reviewer block in the intent step');
  const reviewerBody = reviewer[0]?.[1] ?? '';
  assert.equal(
    [...reviewerBody.matchAll(/<li>/gu)].length,
    5,
    'five questions, one per part of the intent',
  );
  assert.ok(
    step.indexOf('step-level--reviewer') < step.indexOf('class="step-instructions'),
    'the reviewer option precedes the actions',
  );
  assert.match(
    step,
    /Замысел готов, если:[\s\S]*<li>[\s\S]*<li>[\s\S]*<li>[\s\S]*<li>[\s\S]*<li>/u,
    'readiness list in the working level',
  );
  const reviewerPlain = reviewerBody.replace(/<[^>]+>/gu, ' ');
  assert.match(
    reviewerPlain,
    /Результат[\s\S]*(?:пуста|только технику)/u,
    'the reviewer checks the Result part, including an empty or purely technical one',
  );
  assert.match(
    reviewerPlain,
    /Шапка полная[\s\S]*владелец решения[\s\S]*состояние/u,
    'the header check covers owner and state',
  );
  const stageOutput = (await loadGuides())['0'].output;
  assert.ok(
    html.split(stageOutput.replace(/&/gu, '&amp;')).length - 1 <= 1,
    'the working result is not repeated on the page',
  );
  assert.doesNotMatch(
    html,
    /владелец продукта принимает замысел/u,
    'the process panel names the decision owner',
  );
  assert.equal(
    html.split('step-level--reviewer"').length - 1,
    1,
    'no reviewer level in other steps',
  );
  for (const other of ['0a', '1'] as const)
    assert.doesNotMatch(
      await renderGuide(other),
      /step-level--reviewer/u,
      `guide ${other} has no reviewer level`,
    );
});

const assertMarkdownBeforeGit = (standalone: LearnerStep[]) => {
  assert.ok(
    standalone[0]?.anchor === 'step-01' &&
      standalone[2]?.anchor === 'step-03' &&
      standalone[0].title.includes('Markdown') &&
      standalone[2].title.includes('Git'),
    'Markdown is explained before saving the document in Git',
  );
};

const assertStepFigureOrder = (id: string, index: number, step: string) => {
  const figureAt = step.indexOf('<figure class="course-figure');
  assert.ok(figureAt > step.indexOf('</h3>'), `${id}.${index + 1}: diagram follows the heading`);
  assert.ok(
    step.indexOf('<div class="step-why">') < figureAt,
    `${id}.${index + 1}: purpose precedes the diagram`,
  );
  assert.ok(figureAt < step.indexOf('<div class="step-instructions">'));
  const figure = /<figure class="course-figure\b[^>]*>[\s\S]*?<\/figure>/u.exec(step)?.[0] ?? '';
  assert.doesNotMatch(figure, /\bhidden\b|display:\s*none/iu, 'unenhanced panels remain visible');
};

const INTRO_RAIL_EDGE: Record<'0' | '0a', RegExp> = {
  '0': /course-route__edge--next" href="p2-git\.html"/u,
  '0a': /course-route__edge--prev" href="p1-zachem\.html"/u,
};

const assertIntroGuidePage = async (id: '0' | '0a', guides: LearnerGuides) => {
  const html = await renderGuide(id);
  for (const [index] of guides[id].steps.entries()) {
    assertStepFigureOrder(id, index, renderedStepHtml(html, index + 1) ?? '');
  }
  if (id === '0a') {
    const figure = figureHtml(guides[id].steps[0], '0a.1');
    assert.match(figure, /Файл intent\.md/u);
    assert.match(figure, /Предпросмотр/u);
    assert.doesNotMatch(figure, /data-pane=/u, 'source and preview remain visible together');
  }
  assert.doesNotMatch(html, /id="implementation"|class="platform-card/u);
  assert.doesNotMatch(html, /undefined/u, 'all new maps supply reader-facing values');
  assert.match(railFor(id), INTRO_RAIL_EDGE[id]);
};

const assertOverviewRolesAndLife = (guides: LearnerGuides) => {
  const overview = figureHtml(guides['0'].steps[0], '0.1');
  assert.equal((overview.match(/<svg\b/gu) ?? []).length, 1, 'one global process diagram');
  for (const label of [
    'Намерение и план',
    'Анализ требований',
    'Архитектура и дизайн',
    'Реализация',
    'Тестирование',
    'Выпуск',
    'Наблюдение',
  ])
    assert.ok(overview.includes(label));
  assert.doesNotMatch(
    overview,
    /6 передач|3 передачи|совпадают с кодом/u,
    'no unsupported efficiency or freshness promise',
  );
  assert.doesNotMatch(
    overview,
    /data-figure-pick|data-pane=/u,
    'the comparison never hides a lane',
  );
  const roles = figureHtml(guides['0'].steps[1], '0.2');
  assert.match(roles, /data-figure-pick/u);
  assert.equal((roles.match(/data-pane=/gu) ?? []).length, 4);
  const life = figureHtml(guides['0'].steps[4], '0.5');
  assert.match(life, /data-figure-stepper/u);
  assert.equal((life.match(/data-pane=/gu) ?? []).length, 5);
};

await test('introductory blocks lead with open figures and omit implementation', async () => {
  const guides = await loadGuides();
  assert.equal(guides['0'].steps.length, 7);
  assertMarkdownBeforeGit(guides['0a'].steps);
  for (const id of ['0', '0a'] as const) await assertIntroGuidePage(id, guides);
  assertOverviewRolesAndLife(guides);
  assert.match(railFor('1'), /course-route__edge--prev" href="i4-accept\.html"/u);
});

const assertSchemesPrecedeActions = async (
  id: 'sdd' | '3',
  expectedSteps: number,
  guides: LearnerGuides,
) => {
  const html = await renderGuide(id);
  assert.equal(guides[id].steps.length, expectedSteps);
  for (const [index] of guides[id].steps.entries()) {
    const block = blockOf(html, index + 1, id);
    const diagramAt = block.indexOf('<figure class="course-figure');
    assert.ok(
      diagramAt > block.indexOf('</h3>') && diagramAt < block.indexOf('class="step-instructions'),
      `${id} step ${index + 1}: scheme precedes the action list`,
    );
  }
};

const assertStepThreeAcceptance = (guides: LearnerGuides) => {
  const life = figureHtml(guides['3'].steps[3], '3.4');
  assert.deepEqual(
    [...life.matchAll(/data-pane="(\d+)"/gu)].map((match) => match[1]),
    ['1', '2', '3', '4', '5'],
  );
  assert.match(life, /Архивирование на шаге 3 курса запрещено/u);
  const acceptancePane = /<section[^>]*data-pane="3"[\s\S]*?<\/section>/u.exec(life)?.[0] ?? '';
  const acceptanceFigure = figureHtml(guides['3'].steps[7], '3.8');
  for (const role of ['Владелец продукта', 'Аналитик', 'Техлид', 'Архитектор']) {
    assert.ok(acceptancePane.includes(role), `life cycle shows ${role}'s mark`);
    assert.ok(acceptanceFigure.includes(role), `acceptance shows ${role}'s mark`);
  }
  const acceptanceStep = guides['3'].steps[7];
  assert.ok(acceptanceStep, '3: the acceptance step exists');
  const acceptance = visibleStepText(acceptanceStep);
  assert.match(
    acceptance,
    /После одобрения последней версии по правилу приёмки[\s\S]*примите правки/u,
  );
  assert.match(
    (guides['3'].roles ?? []).join(' '),
    /Нужно одобрение владельца продукта и комментарии аналитика и техлида[\s\S]*архитектор комментирует по признакам[\s\S]*или при споре/u,
  );
  assert.match(
    acceptance,
    /После каждой правки[\s\S]*одобрение владельца продукта заново на последней версии/u,
  );
  assert.match(
    exampleContent(guides['3'].steps[8], '3.9'),
    /одно одобрение владельца продукта и комментарии аналитика и техлида[\s\S]*комментарий архитектора[\s\S]*приёмка ожидается/u,
  );
};

const assertDesignFigureWithoutArrows = (guides: LearnerGuides) => {
  const design =
    /<svg[^>]*aria-labelledby="r3-design-t[\s\S]*?<\/svg>/u.exec(
      figureHtml(guides['3'].steps[2], '3.3'),
    )?.[0] ?? '';
  assert.equal((design.match(/<rect /gu) ?? []).length, 4);
  assert.doesNotMatch(design, /<path|<marker/u, 'the four independent checks have no arrows');
  assert.match(figureHtml(guides['3'].steps[2], '3.3'), /design\.md не нужен/u);
};

await test('SDD and step 3 lead every step with a scheme and retain the human acceptance boundary', async () => {
  const guides = await loadGuides();
  await assertSchemesPrecedeActions('sdd', 6, guides);
  await assertSchemesPrecedeActions('3', 9, guides);
  assertStepThreeAcceptance(guides);
  assertDesignFigureWithoutArrows(guides);
  for (const id of ['sdd', '3'] as const)
    assert.doesNotMatch(await renderGuide(id), /href="stage-[123]-ai\.html"/u);
  assert.doesNotMatch(
    JSON.stringify(guides['3']),
    /календарн|Даты учебные|r3-days/u,
    '3: days are not compared (owner decision 07.10)',
  );
  const continuation = guides['3'].steps[8];
  assert.ok(continuation?.model, 'the continuation is a step disclosure');
  assert.match(guides['3'].summary, /intents\/clear-calculation-result\.html/u);
  assert.doesNotMatch(
    JSON.stringify(guides),
    /intent-copy\.md|неизменяемая копия (?:интента|замысла)/u,
  );
});

await test('feedback rules for the introduction, Markdown/Git and SDD guides: words before practice, application after it', async () => {
  for (const id of ['0', '0a', 'sdd'] as const) {
    const rendered = await renderGuide(id);
    const terms = rendered.indexOf('id="course-terms"');
    const steps = rendered.indexOf('id="work-steps"');
    const application = rendered.indexOf('class="course-application"');
    const goalStart = rendered.indexOf('class="lesson-goal"');
    const goal = rendered.slice(goalStart, rendered.indexOf('</section>', goalStart));
    assert.ok(terms > 0 && terms < steps, `${id}: short glossary stands before the steps`);
    assert.ok(application > steps, `${id}: where to apply it stands after the practice`);
    assert.doesNotMatch(
      goal,
      /Используйте|Где применять/u,
      `${id}: the goals block does not carry the application advice`,
    );
  }
});

await test('feedback J1–J3: own-project path in 0a, SDD rationale and validate/review/acceptance goal', async () => {
  const zeroA = await renderGuide('0a');
  assert.match(
    zeroA,
    /Create blank project[\s\S]*Project name[\s\S]*Project URL[\s\S]*Visibility level[\s\S]*Private[\s\S]*Initialize repository/u,
  );
  const sdd = await renderGuide('sdd');
  assert.match(
    sdd,
    /id="course-why"[\s\S]*proposal[\s\S]*specs[\s\S]*tasks[\s\S]*validate[\s\S]*archive/u,
  );
  assert.match(
    sdd,
    /проверяет validate[^<]*форму[^<]*ревью[^<]*владелец продукта, аналитик, техлид[^<]*принимает[^<]*владелец решения/u,
  );
  assert.match(sdd, /ревью — по <a href="s2-review\.html#acceptance-rule">правилу приёмки<\/a>/u);
  assert.doesNotMatch(sdd, /другой аналитик/u, 'review retains all three human roles');
});

await test('feedback F1–F2: every route guide opens with a page-level «Зачем это нужно», and the intent example names the decision owner', async () => {
  const routeIds = ['1', '2', '3', '3-star', 'delivery', '4-new', '4-legacy'] as const;
  for (const id of [...routeIds, 'sdd'] as const) {
    const html = await renderGuide(id);
    const why =
      (['3-star', '4-new', '4-legacy'].includes(id)
        ? /<div id="course-why">([\s\S]*?)<\/div>[\s\S]*?<\/header>/u.exec(html)
        : /<details class="prep-fold" id="course-why"><summary>Зачем это нужно<\/summary>([\s\S]*?)<\/details>/u.exec(
            html,
          ))?.[1] ?? '';
    assert.match(why, /Проблема[\s\S]*Цель/u, `guide ${id}: проблема → цель`);
    assert.doesNotMatch(why, /Раньше/u, `guide ${id}: no Раньше frame`);
    if (id !== 'sdd') {
      // The SDD rationale is longer and makes no mention of Git
      assert.match(why, /Git/u, `guide ${id}: why this format`);
      assert.ok(
        (withoutTags(why).match(/[.!?](?:\s|$)/gu) ?? []).length <= 4,
        `guide ${id}: at most four sentences`,
      );
    }
  }
  const stageZero = (await loadGuides())['0'];
  assert.doesNotMatch(stageZero.summary, /Раньше/u, 'guide 0: no Раньше frame in the summary');
  assert.match(
    stageZero.summary,
    /Проблема[\s\S]*Цель/u,
    'guide 0: problem and goal in the summary',
  );
  const markdownSample = exampleContent((await loadGuides())['0a'].steps[0], '0a.1');
  assert.doesNotMatch(
    markdownSample,
    /владельцем продукта/u,
    'the introductory Markdown sample is a Git exercise, not product acceptance; later conflict resolution may name the product owner',
  );
});

await test('a resource link in the hero rationale receives the same publication markup as in the body', async () => {
  const link = '<a href="../corporate-resources.html#tools">Проверить инструменты</a>';
  // The hook receives the cloned guide set of one render, and the test sets one field on it.
  const body = await renderGuide('1', (guides) => {
    Object.assign(guides['1'], { rationale: link });
  });
  const published = /<a [^>]*>Проверить инструменты[\s\S]*?<\/a>/u.exec(body)?.[0];
  assert.ok(published);
  assert.match(published, /target="_blank" rel="noopener noreferrer"/u);
  assert.match(published, /в новой вкладке/u);
  for (const id of ['3-star', '4-team', '4-new', '4-legacy'] as const) {
    const html = await renderGuide(id, (guides) => {
      Object.assign(guides[id], { rationale: link });
    });
    const [hero = ''] = html.split('</header>');
    assert.ok(hero.includes(`<div id="course-why">${published}</div>`), id);
  }
});
