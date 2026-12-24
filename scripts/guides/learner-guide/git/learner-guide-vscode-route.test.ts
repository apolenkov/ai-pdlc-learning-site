import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { checkTexts } from '../../check-texts.ts';
import { guideContent } from '../../guide-content.ts';
import { loadGuides, renderGuide } from '../learner-guide-test-support.ts';

const examplesText = (step: { example?: { content: string }; examples?: { content: string }[] }) =>
  [step.example, ...(step.examples ?? [])].map((example) => example?.content ?? '').join('\n');

const isDetails = (action: string) => action.trimStart().startsWith('<details');

/** The note may take several paragraphs: all of them are read as one. */
const submissionNote = (lesson: string): string =>
  [...lesson.matchAll(/<p class="submission-note">([\s\S]*?)<\/p>/gu)]
    .map((found) => found[1])
    .join(' ');

await test('step 1 and step 2 run VS Code-first: no visible terminal route or mandatory SHA entry', async () => {
  const guides = await loadGuides();
  const r1Push = guides['1'].steps.find((step) => step.title.startsWith('Сверьте с образцом'))!;
  const r1PushVisible = r1Push.actions.filter((action) => !isDetails(action)).join('\n');
  assert.match(
    r1PushVisible,
    /Publish Branch|Push/u,
    'step 1 visible route still publishes the personal branch',
  );
  assert.match(
    r1PushVisible,
    /Jira/iu,
    'step 1 visible route still records the branch link in Jira',
  );
  const r2Pr = guides['2'].steps.find((step) =>
    step.title.startsWith('Запрос на слияние из ветки шага 2'),
  )!;
  const r2PrVisible = r2Pr.actions.filter((action) => !isDetails(action)).join('\n');
  assert.match(
    r2PrVisible,
    /course\/your_login\/stage-2-reset/u,
    'step 2 MR keeps the personal step 2 source branch',
  );
  assert.match(
    r2PrVisible,
    /course\/your_login\/stage-1-error-result/u,
    'step 2 MR keeps the personal step 1 base branch',
  );

  const env = guideContent;
  for (const id of ['1', '2'] as const) {
    assert.doesNotMatch(
      (env.prerequisites[id] ?? []).join('\n'),
      /\bSHA\b|rev-parse\s+HEAD/iu,
      `${id}: visible prerequisites must not demand a stored full SHA`,
    );
  }
  const notes: Record<string, string> = {};
  for (const id of ['1', '2'] as const) {
    notes[id] = submissionNote(await renderGuide(id));
  }
  assert.ok(Object.values(notes).every(Boolean), 'submissionNotes block must exist');
  for (const id of ['1', '2'] as const) {
    assert.ok(notes[id], `${id}: submission note must exist`);
    assert.doesNotMatch(
      notes[id],
      /\bSHA\b|rev-parse\s+HEAD/iu,
      `${id}: the visible submission note must not demand a manual full SHA`,
    );
  }
});

await test('step 3 continues the accepted step 2 result VS Code-first without a manual SHA', async () => {
  const guides = await loadGuides();
  const prompt = guides['3'].steps.at(-1)!.model!.prompt;
  assert.doesNotMatch(
    prompt,
    /^\/[a-z-]+/imu,
    'the copied prompt must not start with a slash command the 1.12-generated project lacks',
  );
  assert.match(
    prompt,
    /skill[\s\S]{0,80}openspec-propose|openspec-propose[\s\S]{0,80}skill/iu,
    'the prompt must invoke the installed openspec-propose project skill by name',
  );

  const guide = guides['3'];
  const visible = [
    guide.summary,
    guide.output,
    ...checkTexts(guide),
    ...guide.steps.flatMap((step) => [
      step.title,
      step.result,
      step.trouble,
      ...step.actions.filter((action) => !isDetails(action)),
      examplesText(step),
    ]),
  ].join('\n');
  assert.doesNotMatch(
    visible,
    // OpenSpec uses SHALL in requirement examples.
    /\bSHA\b/u,
    '3: the visible route must hand off via MR and personal branch, not a manual SHA',
  );
  assert.match(
    JSON.stringify(guide),
    /git rev-parse HEAD/u,
    '3: the exact commit check must stay available in collapsed help',
  );
  const handoff = guides['3'].steps.at(-1)!;
  assert.match(
    examplesText(handoff),
    /запрос <ССЫЛКА_НА_ЗАПРОС_ШАГА_3>/iu,
    'step 3 handoff receipt must name the planning request in plain Russian',
  );
  assert.match(
    JSON.stringify(handoff),
    /организатор[\s\S]{0,120}точн\p{L}* сохранённ\p{L}* верси/iu,
    'step 3 handoff must retain the organizer-requested exact saved version check',
  );
});

await test('step 3 prerequisites and submission notes accept the branch and MR without a stored SHA', async () => {
  const { prerequisites } = guideContent;
  const notes: Record<string, string> = {};
  for (const id of ['3'] as const) {
    notes[id] = submissionNote(await renderGuide(id));
  }
  assert.ok(Object.values(notes).every(Boolean), 'submissionNotes block must exist');

  for (const id of ['3'] as const) {
    const prerequisitesText = (prerequisites[id] ?? []).join('\n');
    assert.doesNotMatch(
      prerequisitesText,
      /\bSHA\b|rev-parse|полный чистый/iu,
      `${id}: visible prerequisites must not demand a stored full SHA`,
    );
    assert.match(
      prerequisitesText,
      id === '3' ? /принятый запрос/u : /MR/u,
      `${id}: prerequisites keep the accepted MR link as entry evidence`,
    );
    assert.match(
      prerequisitesText,
      /ветк/iu,
      `${id}: prerequisites keep the personal branch as entry evidence`,
    );
    assert.ok(notes[id], `${id}: submission note must exist`);
    assert.doesNotMatch(
      notes[id],
      /\bSHA\b|rev-parse/iu,
      `${id}: the submission note must not demand a manual full SHA`,
    );
  }
  assert.match(
    notes['3']!,
    /запрос в личную ветку назначения/iu,
    'step 3 submission keeps the MR into the personal base branch',
  );
  assert.match(
    notes['3']!,
    /актуальной версии — одно одобрение владельца продукта и комментарии аналитика и техлида[\s\S]*архитектор оставляет комментарий по признакам или при споре[\s\S]*приёмка ожидается/iu,
    'step 3 submission records one manager approval, reviewer comments and the conditional architect comment',
  );
  assert.match(
    notes['3']!,
    /организатор|из MR|по ссылке/iu,
    'step 3 submission leaves the exact commit to the MR link or the organizer',
  );
});
