/**
 * The guide-page checks of the release lesson: the roles and the worked answer, the order of
 * the action list and the wording the lesson must not use. The contract keeps the file form.
 */
import assert from 'node:assert/strict';

import { checkTexts } from '../../guides/check-texts.ts';
import { assertIntentLinks, type GuideShape } from '../lesson-contract-common.ts';

export const assertRolesAndAnswer = (guide: GuideShape): void => {
  assert.match(
    guide.roles?.[0] ?? '',
    /Владелец продукта решает выпуск и возврат/u,
    'roles name the human release owner',
  );
  assert.match(
    guide.roles?.[1] ?? '',
    /Модель \(ИИ\) по желанию готовит только черновик/u,
    'roles make the model optional and limit it to a draft',
  );
  const answer = guide.checkAnswer;
  assert.ok(answer, 'the lesson has a worked answer');
  assert.match(
    answer,
    /В задании после выпуска на 9 999 ₽/u,
    'worked answer speaks about the task',
  );
  assert.match(answer, /остановить и вернуться/u);
  assert.match(answer, /git revert --no-edit/u);
  assert.match(answer, /новым коммитом/u);
  assert.match(answer, /npm run check/u);
  assert.match(answer, /npm run dev/u);
  assert.match(answer, /принимает человек/u);
  assert.match(answer, /SemVer/u);
  assert.doesNotMatch(answer, /В примере|ограничить|ошибочную правку/iu);
};

const assertActionOpening = (actions: string): void => {
  assert.match(
    actions,
    /Откройте принятое изменение:/u,
    'the first action opens the accepted change',
  );
  assert.match(
    actions,
    /Откройте свой <code>release\.md<\/code>/u,
    'the learner opens an existing file',
  );
  assert.match(actions, /уже написанное сохраните/u, 'already written content is kept');
  assert.match(
    actions,
    /если файла нет, создайте его из шаблона/u,
    'a missing file is created from the template',
  );
  assert.match(actions, /Остальные файлы и код не меняйте/u, 'other files and code stay untouched');
};

const assertActionRecord = (actions: string): void => {
  assert.match(
    actions,
    /До выпуска выберите версию/u,
    'pre-release preparation precedes the record',
  );
  assert.match(
    actions,
    /Запишите в <code>release\.md<\/code> версию/u,
    'the record step writes the prepared fields',
  );
  assert.match(
    actions,
    /Вопрос задания: что делать, если после выпуска/u,
    'the decision step comes after release',
  );
  assert.match(actions, /Проверьте форму записи в OpenSpec:/u, 'the form check comes last');
};

const assertActionOrder = (actions: string): void => {
  assert.ok(
    actions.indexOf('До выпуска выберите версию') <
      actions.indexOf('Запишите в <code>release.md</code> версию'),
    'the return rehearsal precedes the record',
  );
  assert.ok(
    actions.indexOf('Запишите в <code>release.md</code> версию') <
      actions.indexOf('Вопрос задания: что делать, если после выпуска'),
    'the record precedes the post-release decision',
  );
  assert.ok(
    actions.indexOf('Вопрос задания: что делать, если после выпуска') <
      actions.indexOf('Проверьте форму записи в OpenSpec:'),
    'the decision precedes the form check',
  );
};

const assertActionFormCheck = (actions: string): void => {
  assert.match(actions, /Модель \(ИИ\)/u, 'the AI boundary is named in the step');
  assert.match(
    actions,
    /npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta/u,
    'OpenSpec validation rechecks the Store after the archive, with release.md',
  );
  assert.match(actions, /0 failed/u, 'expected validation result');
  assertIntentLinks(actions, {
    html: 'intent page is linked',
    markdown: 'direct markdown is linked',
  });
};

export const assertActions = (actions: string): void => {
  assertActionOpening(actions);
  assertActionRecord(actions);
  assertActionOrder(actions);
  assertActionFormCheck(actions);
};

export const assertNoLimitedDecision = (guide: GuideShape): void => {
  assert.match(
    guide.output,
    /продолжить выпуск или остановить и вернуться/u,
    'result names both decisions',
  );
  assert.match(guide.summary, /остановить его и вернуться/u, 'goal names the two decisions');
  assert.doesNotMatch(guide.summary, /ограничить/iu);
  assert.doesNotMatch(guide.output, /ограничить/iu);
  assert.doesNotMatch(checkTexts(guide).join('\n'), /ограничить/iu);
  assert.doesNotMatch(guide.checkAnswer ?? '', /ограничить/iu);
  assert.doesNotMatch((guide.roles ?? []).join('\n'), /ограничить/iu);
};
