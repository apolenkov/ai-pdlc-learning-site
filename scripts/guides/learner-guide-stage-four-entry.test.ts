import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';
import { assertVsCodeCloneNames, stepDisclosures } from './contract/learner-guide-contract.ts';
import { loadGuides, renderGuide } from './learner-guide-test-support.ts';

await test('step 5 save step leads with the VS Code route and keeps the terminal sequence in step.advanced', async () => {
  const guides = await loadGuides();
  const save = guides['3-star'].steps.find((step) => step.title.startsWith('Сохраните запрос'))!;
  const isDetails = (action: string) => action.trimStart().startsWith('<details');
  const visible = save.actions.filter((action) => !isDetails(action)).join('\n');
  assert.match(visible, /Source Control/u);
  assert.match(visible, /openspec\/changes\/limit-credit-amount/u);
  assert.match(visible, /docs\/course\/requirements-traceability\.md/u);
  assert.match(visible, /origin[^.]{0,80}ваш\p{L}* форк\p{L}*|origin[^.]{0,40}for?k/iu);
  assert.match(visible, /IMPORT_BASE_BRANCH/u);
  assert.match(visible, /Поля запроса на слияние/u);
  assert.match(visible, /принудительную отправку[^.]{0,80}(?:не|останов)/iu);
  assert.match(
    visible,
    /Stage Changes[\s\S]*В терминале:<pre><code>git add openspec\/changes\/limit-credit-amount[\s\S]*Commit[\s\S]*git commit -m[\s\S]*Push[\s\S]*git push -u origin/u,
    'the visible VS Code actions carry their adjacent terminal commands in order',
  );
  const terminal = save.advanced ?? '';
  assert.ok(terminal, 'step 5 must keep the terminal commit/push sequence in step.advanced');
  assert.match(terminal, /git add openspec\/changes\/limit-credit-amount/u);
  assert.match(terminal, /git diff --cached/u);
  assert.match(terminal, /git push -u origin course\/&lt;LOGIN&gt;\/stage-4-amount-limits/u);
  const prFields = [save.example, ...(save.examples ?? [])].find(
    (example) => example && /^source:/mu.test(example.content),
  );
  assert.ok(prFields, 'step 5 must keep the explicit MR source/base pair');
  assert.match(prFields.content, /^source: course\/<LOGIN>\/stage-4-amount-limits$/mu);
  assert.match(
    prFields.content,
    /^base: <IMPORT_BASE_BRANCH>$/mu,
    'step 5 MR must target the organizer-issued base, not a login-derived name',
  );
  const exactChecks = stepDisclosures(save).find(
    (action) => isDetails(action) && /Точные команды проверок/u.test(action),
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

await test('step 5 entry selects the issued IMPORT_BASE_BRANCH through VS Code', async () => {
  const guides = await loadGuides();
  const entry = guides['3-star'].steps[1]!;
  const isDetails = (action: string) => action.trimStart().startsWith('<details');
  const visible = entry.actions.filter((action) => !isDetails(action)).join('\n');
  const allText = `${entry.actions.join('\n')}\n${entry.advanced ?? ''}\n${[entry.example, ...(entry.examples ?? [])].map((example) => example?.content ?? '').join('\n')}`;
  assertVsCodeCloneNames(visible, 'step 5 step 1 must clone the learner fork through VS Code');
  assert.match(
    visible,
    /IMPORT_BASE_BRANCH/u,
    'step 5 step 1 must tell the learner to select the organizer-issued IMPORT_BASE_BRANCH',
  );
  assert.doesNotMatch(
    allText,
    /git clone[^<&\n]*--branch/u,
    'step 5 step 1 must not clone with --branch onto a hardcoded base',
  );
  assert.doesNotMatch(
    visible,
    /stage-4-amount-limits/u,
    'step 5 step 1 must not create the analytical work branch before setup',
  );
});

await test('step 5 keeps only the current Store workflow without retired-base prose', async () => {
  const guides = await loadGuides();
  const r4Text = JSON.stringify(guides['3-star']);
  assert.doesNotMatch(
    r4Text,
    /уже проходили шаг 5|старой базе|старого поколения|stage-4-import-base|старая personal base|старой import-base/iu,
    'step 5 must not keep prose that exists only for the retired implementation',
  );
  assert.match(
    r4Text,
    /(?:собственн\p{L}*|ваш) принят\p{L}* результат шага 3/u,
    'step 5 must keep the learner-owned accepted step 3 result entry',
  );
  assert.match(
    r4Text,
    /выданный организатором проверенный учебный комплект/u,
    'step 5 must keep the organizer-verified kit entry',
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
