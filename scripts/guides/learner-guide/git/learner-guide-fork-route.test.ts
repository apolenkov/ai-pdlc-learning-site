import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { loadGuides, readGuideSource, renderGuide } from '../learner-guide-test-support.ts';

const isDetails = (action: string) => action.trimStart().startsWith('<details');

await test('stage 1 forks first, clones the learner fork and pushes to origin', async () => {
  const guides = await loadGuides();
  const stageOne = JSON.stringify(guides['1']);
  const stageOneEntry =
    guides['1'].steps.find((step) => step.mockup?.kind === 'gitlab-fork')?.advanced ?? '';
  const source = await readGuideSource();
  assert.match(stageOne, /центральн\S* учебн\S* репозитор/iu);
  assert.match(stageOne, /корпоративн\S* форк/iu);
  assert.match(stageOne, /main[^.]{0,80}защищ/iu);
  assert.match(stageOne, /course\/your_login\/\.\.\./u);
  assert.match(
    stageOne,
    /На шаге 1 курса сохраните спецификацию в своей ветке; запрос на слияние(?: \(Merge Request, MR\))? и одобрение появ(?:ится|ятся) на шаге 2 курса/u,
  );
  assert.doesNotMatch(
    stageOne,
    /запросите у автора[^.]{0,120}доступ Write|Когда Write выдан|403 Permission denied/iu,
  );
  assert.doesNotMatch(stageOne, /администратор\S*[^.]{0,120}Поленков/iu);
  assert.doesNotMatch(source, /текст обращения/iu);
  assert.doesNotMatch(stageOne, /замените origin/iu);
  assert.equal(Object.hasOwn(guides['1'], 'optionalPractice'), false);
  assert.doesNotMatch(stageOne, /New repository|git init -b main|remote add origin/u);
  assert.doesNotMatch(
    JSON.stringify(guides['1'], (key, value: unknown) => (key === 'mockup' ? undefined : value)),
    /Private/u,
    'the fictional visibility stays inside the labelled mockup and is not prescribed to the learner',
  );
  assert.doesNotMatch(stageOneEntry, /apolenkov/u);
  assert.doesNotMatch(
    stageOne + (await renderGuide('1')),
    /CORPORATE_FORK_URL|push_remote|fork_url|remote add fork/u,
  );
});

await test('later stages keep personal branches in one fork and push directly to origin', async () => {
  const guides = await loadGuides();
  const laterStages = JSON.stringify([guides['2'], guides['3']]);
  assert.match(laterStages, /обе личные ветки[^.]{0,160}одном корпоративном (?:fork|форке)/iu);
  assert.match(
    laterStages,
    /(?:MR|запрос\S* на слияние)[^.]{0,160}внутри[^.]{0,80}(?:fork|форка)/iu,
  );
  assert.match(laterStages, /ссылк\S*[^.]{0,80}организатор/iu);
  assert.doesNotMatch(laterStages, /Когда Write выдан/iu);
  assert.match(laterStages, /(?:force|принудительн\S* отправк\S*)[^.]{0,80}не использ/iu);
  for (const branch of ['stage-2-reset', 'stage-3-reset-years']) {
    assert.match(laterStages, new RegExp(`git push -u origin course/your_login/${branch}`, 'u'));
  }
  assert.match(laterStages, /git push -u origin course\/your_login\/stage-3-base/u);
  assert.match(
    laterStages,
    /git clone https:\/\/gitlab\.example\.invalid\/your_login\/ai-pdlc-learning-stage-3\.git/u,
  );
  assert.doesNotMatch(
    laterStages + (await renderGuide('2')) + (await renderGuide('3')),
    /CORPORATE_FORK_URL|push_remote|fork_url|remote add fork/u,
  );
});

await test('step 2 handoff keeps the learner on the accepted step 2 branch and records the merge direction', async () => {
  const guides = await loadGuides();
  const close = guides['2'].steps.at(-1)!;
  const closeText = close.actions.join('\n');
  const closeVisible = close.actions.filter((action) => !isDetails(action)).join('\n');
  assert.match(
    closeVisible,
    /в той же (?:папке|checkout)/iu,
    'the visible handoff must keep the same checkout for the step 3 entry',
  );
  assert.match(
    closeVisible,
    /оставайтесь на[^.]{0,160}stage-2-reset|stage-2-reset[^.]{0,160}(?:основа|результат)[^.]{0,80}шага 3/iu,
    'the visible handoff must keep the learner on the accepted step 2 branch',
  );
  assert.match(
    closeText,
    /правки шага 2 курса приняты в личную ветку шага 1 курса <code>course\/your_login\/stage-1-error-result<\/code>/u,
    'the reviewed step 2 → step 1 merge direction stays recorded',
  );
});

await test('step 2 review example is a GitLab mockup and the guide renders no GitHub capture', async () => {
  const step = (await loadGuides())['2'].steps.find(
    (item) => item.title === 'Одобрение; признаки или спор — архитектор',
  );
  assert.ok(step, 'step 2 human-review step is missing');
  assert.equal(step.mockup?.kind, 'gitlab-review');
  const html = await renderGuide('2');
  assert.doesNotMatch(html, /github[^"]*\.png/iu);
});
