import assert from 'node:assert/strict';

import type { SabotageCase } from '../lesson-test-support.ts';
import { replaceInAction, step } from './lesson-release-case-helpers.ts';
import { taskQuestion } from './lesson-release-contract.ts';

// Zero-based positions of the five actions; the case titles number them from one.
const ACTION_1 = 0;
const ACTION_2 = 1;
const ACTION_3 = 2;
const ACTION_4 = 3;
const ACTION_5 = 4;

// One rewriter per action, so every case names only the text it rewrites.
const rewriteAction1 = replaceInAction(ACTION_1);
const rewriteAction2 = replaceInAction(ACTION_2);
const rewriteAction3 = replaceInAction(ACTION_3);
const rewriteAction4 = replaceInAction(ACTION_4);
const rewriteAction5 = replaceInAction(ACTION_5);

const actionOpenCases = (): SabotageCase[] => [
  ['actions', (guide) => (step(guide).actions = [])],
  [
    'action 1 opens the accepted change',
    (guide) => {
      rewriteAction1(guide, 'Откройте принятое изменение:', 'Прочитайте:');
    },
  ],
  [
    'action 1 keeps written content',
    (guide) => {
      rewriteAction1(guide, 'уже написанное сохраните', 'начните заново');
    },
  ],
  [
    'action 1 creates a missing file',
    (guide) => {
      rewriteAction1(guide, 'если файла нет, создайте его из шаблона. ');
    },
  ],
  [
    'action 1 leaves other files untouched',
    (guide) => {
      rewriteAction1(guide, 'Остальные файлы и код не меняйте.');
    },
  ],
];

const actionVersionCases = (): SabotageCase[] => [
  [
    'action 2 SemVer rule',
    (guide) => {
      rewriteAction2(
        guide,
        /MAJOR — несовместимые изменения, MINOR — новые возможности с сохранением совместимости, PATCH — исправления с сохранением совместимости/u,
        'MAJOR, MINOR, PATCH',
      );
    },
  ],
  [
    'action 2 reads SHA from HEAD',
    (guide) => {
      rewriteAction2(guide, '<code>git rev-parse HEAD</code>', '<code>git log</code>');
    },
  ],
  [
    'action 2 clones with history',
    (guide) => {
      rewriteAction2(
        guide,
        'git clone &lt;папка кода&gt; &lt;временная папка&gt;',
        'cp -r &lt;папка кода&gt; &lt;временная папка&gt;',
      );
    },
  ],
];

const actionRevertCases = (): SabotageCase[] => [
  [
    'action 2 tags chosen version in temporary copy',
    (guide) => {
      rewriteAction2(
        guide,
        'git tag -a v&lt;версия&gt; -m "limit-credit-amount &lt;версия&gt;"',
        'git tag',
      );
    },
  ],
  [
    'action 2 cancels the release commit',
    (guide) => {
      rewriteAction2(guide, /git revert --no-edit &lt;FULL_SHA&gt;/u, 'git undo');
    },
  ],
  [
    'action 2 merge commit names mainline',
    (guide) => {
      rewriteAction2(
        guide,
        /Для merge-коммита \(MR слит в базовую ветку кода\):/u,
        'Если коммит необычный:',
      );
    },
  ],
];

const actionRehearsalStopCases = (): SabotageCase[] => [
  [
    'action 2 merge uses -m 1',
    (guide) => {
      rewriteAction2(guide, '-m 1 ', '');
    },
  ],
  [
    'action 2 runs the practicum check',
    (guide) => {
      rewriteAction2(guide, 'npm run check', 'npm test');
    },
  ],
  [
    'action 2 stops npm run dev before the next step',
    (guide) => {
      rewriteAction2(guide, 'остановите <code>npm run dev</code> перед следующим шагом. ');
    },
  ],
  [
    'action 3 asks for the return condition',
    (guide) => {
      rewriteAction3(
        guide,
        'условие возврата — наблюдаемое отклонение, при котором возвращаетесь',
        'условие',
      );
    },
  ],
];

const actionRehearsalRecordCases = (): SabotageCase[] => [
  [
    'action 2 cancels the commit, not a faulty edit',
    (guide) => {
      rewriteAction2(
        guide,
        'Выберите одну команду. Для обычного коммита:',
        'Отмените ошибочную правку:',
      );
    },
  ],
  [
    'action 2 drops the limited decision everywhere',
    (guide) => {
      rewriteAction2(
        guide,
        'Команды, вывод и результат запишите',
        'Можно ограничить выпуск. Команды запишите',
      );
    },
  ],
  [
    'action 3 records into release.md',
    (guide) => {
      rewriteAction3(guide, 'Запишите в <code>release.md</code> версию', 'Запишите версию');
    },
  ],
];

const actionRehearsalWordsCases = (): SabotageCase[] => [
  [
    'action 3 names the learning environment in words',
    (guide) => {
      rewriteAction3(guide, 'учебную среду словами', 'среду');
    },
  ],
  [
    'action 3 links verification relative to release',
    (guide) => {
      rewriteAction3(
        guide,
        '<code>verification.md</code> относительно <code>release.md</code>',
        '<code>verification.md</code>',
      );
    },
  ],
  [
    'action 3 ties pre-release checks to this commit',
    (guide) => {
      rewriteAction3(guide, 'проверки до выпуска на этом коммите, ');
    },
  ],
  [
    'action 3 says there is no real release environment',
    (guide) => {
      rewriteAction3(guide, 'Учебные события вымышлены, настоящей среды выпуска нет. ');
    },
  ],
];

const actionDecisionDraftCases = (): SabotageCase[] => [
  [
    'action 3 makes AI optional and keeps the person deciding',
    (guide) => {
      rewriteAction3(
        guide,
        /Модель \(ИИ\) можно не использовать:.*$/mu,
        'Модель (ИИ) готовит черновик.',
      );
    },
  ],
  [
    'action 3 keeps the human decision boundary',
    (guide) => {
      rewriteAction3(guide, 'решение принимает человек', 'решение принимает модель');
    },
  ],
];

const actionDecisionTaskCases = (): SabotageCase[] => [
  [
    'action 4 gives the task question and observation',
    (guide) => {
      rewriteAction4(guide, taskQuestion, 'Вопрос задания: что делать?');
    },
  ],
  [
    'action 4 asks to compare with the requirement and decide',
    (guide) => {
      rewriteAction4(
        guide,
        'Сверьте наблюдение с принятым требованием и решите: продолжать выпуск или остановить и вернуться. ',
      );
    },
  ],
];

const actionDecisionRecordCases = (): SabotageCase[] => [
  [
    'action 4 keeps the example apart',
    (guide) => {
      rewriteAction4(guide, 'Схема и пример — о другом выпуске; их строки не переносите. ');
    },
  ],
  [
    'action 4 records the post-release decision and owner',
    (guide) => {
      rewriteAction4(
        guide,
        'Запишите в <code>release.md</code> проверку после выпуска, основание из требования, кто и что решил.',
        'Запишите что-нибудь.',
      );
    },
  ],
];

const actionFormCheckCases = (): SabotageCase[] => [
  [
    'action 5 checks the record form in OpenSpec',
    (guide) => {
      rewriteAction5(guide, 'Проверьте форму записи в OpenSpec:', 'Проверьте запись:');
    },
  ],
  [
    'action 5 keeps the full validate command',
    (guide) => {
      rewriteAction5(
        guide,
        'npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta',
        'npm exec openspec -- validate',
      );
    },
  ],
  [
    'action 5 names the expected valid result',
    (guide) => {
      rewriteAction5(guide, '0 failed', 'passed');
    },
  ],
];

const actionOrderCases = (): SabotageCase[] => [
  [
    'steps follow the life order',
    (guide) => {
      const actions = step(guide).actions;
      const [, second, third] = actions;
      assert.ok(second, 'the step has a second action to swap');
      assert.ok(third, 'the step has a third action to swap');
      [actions[1], actions[2]] = [third, second];
    },
  ],
];

const actionIntentPageCases = (): SabotageCase[] => [
  [
    'action 1 links the intent HTML page',
    (guide) => {
      rewriteAction1(
        guide,
        'examples/credit-calculator-intents/intent-2-credit-limit.html',
        'examples/credit-calculator-intents/README.html',
      );
    },
  ],
  [
    'action 1 links the direct markdown',
    (guide) => {
      rewriteAction1(
        guide,
        'examples/credit-calculator-intents/intent-2-credit-limit.md',
        'examples/credit-calculator-intents/README.md',
      );
    },
  ],
];

const actionReadmeCase = (): SabotageCase[] => [
  [
    'action 1 does not link the intent README',
    (guide) => {
      rewriteAction1(
        guide,
        '<a href="examples/credit-calculator-intents/intent-2-credit-limit.md" download>Скачать .md</a>',
        '<a href="examples/credit-calculator-intents/README.md">README</a>',
      );
    },
  ],
];

export const releaseActionSabotageCases = (): SabotageCase[] => [
  ...actionOpenCases(),
  ...actionVersionCases(),
  ...actionRevertCases(),
  ...actionRehearsalStopCases(),
  ...actionRehearsalRecordCases(),
  ...actionRehearsalWordsCases(),
  ...actionDecisionDraftCases(),
  ...actionDecisionTaskCases(),
  ...actionDecisionRecordCases(),
  ...actionFormCheckCases(),
  ...actionOrderCases(),
  ...actionIntentPageCases(),
  ...actionReadmeCase(),
];
