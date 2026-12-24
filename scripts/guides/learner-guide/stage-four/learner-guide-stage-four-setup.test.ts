import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertLearnerGuideContract,
  type LearnerGuides,
} from '../../contract/learner-guide-contract.ts';
import { loadGuides } from '../learner-guide-test-support.ts';

await test('step 5 setup checks reject name-only and global skill resolution', async () => {
  const nameOnly = await loadGuides();
  const select = (guides: LearnerGuides) =>
    guides['3-star'].steps.find((step) =>
      step.title.startsWith('Подготовьте окружение навыком проекта'),
    )!.examples![0]!;
  select(nameOnly).content =
    'Нужна полная подготовка окружения шага 5. Выбери skill setup-analysis-workspace по имени.';
  assert.throws(() => {
    assertLearnerGuideContract(nameOnly);
  }, /actual Git root|project skill file/);

  const global = await loadGuides();
  select(global).content = select(global)
    .content.replace('<ABSOLUTE-GIT-ROOT>/.agents/skills', '~/.agents/skills')
    .replace('Одноимённый глобальный skill не используй.', 'Используй найденный глобальный skill.');
  assert.throws(() => {
    assertLearnerGuideContract(global);
  }, /must select the project skill file/);
});

await test('step 5 setup checks reject automatic Store overwrite on a different root', async () => {
  const guides = await loadGuides();
  const setup = guides['3-star'].steps.find((step) =>
    step.title.startsWith('Подготовьте окружение навыком проекта'),
  )!;
  const originalTrouble = setup.trouble;
  setup.trouble = setup.trouble.replace(
    /При другой папке[^.]+повторно\./u,
    'При другом root агент автоматически выполняет unregister и регистрирует новый путь.',
  );
  assert.notEqual(
    setup.trouble,
    originalTrouble,
    'the negative control must actually replace the Store conflict instruction',
  );
  assert.throws(() => {
    assertLearnerGuideContract(guides);
  }, /exact old\/new root confirmation/);
});

await test('step 5 setup trouble covers a stopped run whose earlier Kilo output is lost', async () => {
  const setup = (await loadGuides())['3-star'].steps.find((step) =>
    step.title.startsWith('Подготовьте окружение навыком проекта'),
  )!;
  assert.match(
    setup.trouble,
    /не переходите к созданию ветки или изменения/iu,
    'step 5 recovery must stop the learner before the branch and Change steps',
  );
  assert.match(
    setup.trouble,
    /не повторяйте запуск вслепую/iu,
    'step 5 recovery must forbid a blind retry after the stop',
  );
  assert.match(
    setup.trouble,
    /перв\p{L}* неуспешн\p{L}* команд\p{L}* и её код завершения/iu,
    'step 5 recovery must capture the first failed command and its exit status while still visible',
  );
  assert.match(
    setup.trouble,
    /вывод[^.]{0,80}Kilo[^.]{0,80}потерян[^.]{0,200}организатор\p{L}* осмотреть неизменённ\p{L}* рабочую копию и выданн\p{L}* баз\p{L}*/iu,
    'step 5 recovery must hand the unchanged checkout and issued base to the organizer when the output is lost',
  );
  assert.doesNotMatch(
    setup.trouble,
    /rev-parse|ls-remote|git status/iu,
    'step 5 recovery must not demand SHA commands from the learner',
  );
});
