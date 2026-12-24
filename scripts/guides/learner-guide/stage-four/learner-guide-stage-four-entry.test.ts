import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { stepDisclosures } from '../../contract/learner-guide-contract.ts';
import { loadGuides, renderGuide } from '../learner-guide-test-support.ts';

await test('step 5 keeps strict Store validation in the exact-check help and asks for it before commit', async () => {
  const guides = await loadGuides();
  const save = guides['3-star'].steps.find((step) => step.title.startsWith('Сохраните запрос'))!;
  const isDetails = (action: string) => action.trimStart().startsWith('<details');
  const exactChecks = stepDisclosures(save).find(
    (action) => isDetails(action) && action.includes('Точные команды проверок'),
  );
  assert.match(
    exactChecks ?? '',
    /validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta/u,
    'strict Store validation must remain available in collapsed help',
  );
  assert.match(
    save.example?.content ?? '',
    /strict OpenSpec validation/u,
    'the learner must still request the validation before committing',
  );
});

await test('step 5 Explore step routes OpenSpec documentation through the canonical resources anchor', async () => {
  const html = await renderGuide('3-star');
  assert.doesNotMatch(
    html,
    /href="https:\/\/openspec\.dev\/docs"/u,
    'the bare OpenSpec docs home duplicates the curated official-sources section',
  );
  assert.match(
    html,
    /href="\.\.\/corporate-resources\.html#external-resources"[^>]*>[^<]*OpenSpec/iu,
    'the Explore step must point at the canonical official-sources anchor',
  );
});

await test('step 5 keeps REVIEW_REFERENCE in exact-check help with its pending-review meaning', async () => {
  const firstStep = (await loadGuides())['3-star'].steps[1]!;
  assert.doesNotMatch(firstStep.why ?? '', /REVIEW_REFERENCE/u);
  assert.match(
    stepDisclosures(firstStep).join('\n'),
    /REVIEW_REFERENCE<\/code>[^<]{0,240}ссылку на проверку[^<]{0,240}ожидающая проверка не (?:является|считается) одобрением/iu,
    'the exact-check help explains the source review without treating pending review as acceptance',
  );
});

await test('step 5 keeps technical provenance in setup evidence instead of asking learners to transcribe SHA into Jira', async () => {
  const guides = await loadGuides();
  const r4 = guides['3-star'];
  const setup = r4.steps[2]!;
  const setupPrompt = [setup.example, ...(setup.examples ?? [])]
    .map((example) => example?.content ?? '')
    .join('\n');
  assert.match(setupPrompt, /IMPORT_BASE_BRANCH/u);
  assert.match(setupPrompt, /IMPORT_BASE_SHA/u);
  assert.match(setupPrompt, /PLANNING_SHA/u);
  assert.match(setupPrompt, /SERVICE_SHA/u);
  assert.match(setupPrompt, /сравни|сверь/iu);
  assert.match(
    setupPrompt,
    /итоговом отчёте[\s\S]{0,400}фактическ\p{L}* active Changes/iu,
    'the setup prompt must require the final report to enumerate the actual active Changes from the inventory',
  );

  const visible = (step: typeof setup): string =>
    [
      ...step.actions.filter((action) => !action.trimStart().startsWith('<details')),
      step.result,
      step.example?.content ?? '',
      ...(step.examples ?? []).map((example) => example.content),
    ].join('\n');
  const jira = r4.steps[4]!;
  assert.match(visible(jira), /отчёт подготовки/iu);
  assert.doesNotMatch(visible(jira), /полный SHA|<PLANNING_SHA>|<SERVICE_SHA>|service SHA/iu);
  const finish = r4.steps[9]!;
  assert.match(visible(finish), /Source Control/u);
  assert.match(visible(finish), /запрос на слияние/u);
  assert.doesNotMatch(
    visible(finish),
    /полный SHA|head SHA|rev-parse\s+HEAD/iu,
    'the visible handoff uses the reviewed MR commit link rather than manual SHA transcription',
  );
  assert.match(
    finish.advanced ?? '',
    /git diff --cached --check[\s\S]*git commit[\s\S]*git push -u origin/u,
    'the terminal commit/publish route stays in step.advanced and targets the learner fork',
  );
  const finishHandoff = finish.actions.join('\n');
  assert.doesNotMatch(
    finishHandoff,
    /точные версии[^.]{0,80}из отчёта/iu,
    'the handoff must not claim the setup report fixes the final step 5 version',
  );
  assert.match(
    finishHandoff,
    /номер версии планирования из рассмотренного коммита MR[\s\S]*номер версии сервиса из отчёта подготовки[\s\S]*исходные закреплённые версии[\s\S]*из отчёта[\s\S]*актуальным принятым MR/iu,
    'the handoff must take the source/base/planning/service pins from the setup report and the accepted step 5 result from the merged planning MR',
  );
  assert.match(
    stepDisclosures(finish).join('\n'),
    /validate limit-credit-amount --strict --store/u,
    'the strict Store validation remains available, even if the learner delegates it to the agent',
  );
});

await test('step 5 stops when the project skill is missing or incomplete and keeps OpenCode scoped to the equipped base', async () => {
  const setup = (await loadGuides())['3-star'].steps.find((step) =>
    step.title.startsWith('Подготовьте окружение навыком проекта'),
  )!;
  const text = [...setup.actions, setup.advanced ?? ''].join('\n');
  const openCode = setup.advanced ?? '';
  assert.ok(openCode, 'the collapsed OpenCode alternative stays available');
  assert.match(
    openCode,
    /\.agents\/skills/u,
    'the OpenCode fallback must stay scoped to a base that already carries the project skill',
  );
  assert.doesNotMatch(
    openCode,
    /(?:если|когда)[^.]{0,120}без <code>\.agents\/skills|без <code>\.agents\/skills[^.]{0,80}OpenCode/iu,
    'a base missing .agents/skills must not be offered as a reason to switch to OpenCode',
  );
  assert.match(
    text,
    /(?:skill|навык)[^.]{0,20}отсутствует или неполный/iu,
    'the step must name the fail-closed stop when the skill is absent or incomplete',
  );
  assert.match(
    text,
    /смена модели[^.]{0,160}не поможет/iu,
    'the step must state that switching agents does not restore the missing skill',
  );
  const prompt = setup.examples?.[0]?.content ?? '';
  assert.match(
    prompt,
    /SKILL\.md[^.]{0,160}(?:нет|отсутств)[^.]{0,120}останов|(?:нет|отсутств)[^.]{0,80}SKILL\.md[^.]{0,120}останов/iu,
    'the copied prompt must order the agent to stop when the project skill file is absent',
  );
});

await test('step 5 rendered setup stops when an existing project skill ends before Store bootstrap', async () => {
  const html = await renderGuide('3-star');
  const start = html.indexOf('id="step-03"');
  const end = html.indexOf('id="step-04"');
  assert.ok(start >= 0 && end > start, 'step 5 setup step must render');
  const rendered = html.slice(start, end);
  const renderedText = rendered.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ');
  const helpStart = rendered.indexOf('<h4>Стоп — навык отсутствует или неполный');
  const helpEnd = rendered.indexOf('</section>', helpStart);
  assert.ok(
    helpStart >= 0 && helpEnd > helpStart,
    'the collapsed fail-closed stop block must render',
  );
  const recovery = rendered
    .slice(helpStart, helpEnd)
    .replace(/<[^>]+>/gu, ' ')
    .replace(/\s+/gu, ' ');
  assert.match(
    recovery,
    /одноимённый навык заканчивается после npm ci\s*\/\s*npm run setup[^.]{0,100}хранилище[^.]{0,100}обе подготовки/iu,
    'the rendered guide must recognize the existing skill that stops before Store/bootstrap',
  );
  assert.match(
    recovery,
    /Не переходите к следующим шагам, не меняйте модель и не повторяйте запуск вслепую/u,
    'the rendered recovery must prevent continuing, switching agents or retrying blindly',
  );
  assert.match(
    recovery,
    /новую проверенную выдачу с шестью полями[^.]{0,100}шагу 2/iu,
    'the rendered recovery must request a new handoff and restart from step 2',
  );
  assert.match(
    renderedText,
    /Используйте OpenCode, если Kilo недоступен и выданная база содержит полный \.agents\/skills\/setup-analysis-workspace/iu,
    'the rendered OpenCode alternative must require the complete project skill',
  );
});
