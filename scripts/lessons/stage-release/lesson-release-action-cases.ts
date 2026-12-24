import type { SabotageCase } from '../lesson-test-support.ts';
import { replaceAction, step } from './lesson-release-case-helpers.ts';
import { taskQuestion } from './lesson-release-contract.ts';

const actionSetupCases = (): SabotageCase[] => [
  ['actions', (guide) => (step(guide).actions = [])],
  [
    'action 1 opens the accepted change',
    (guide) => {
      replaceAction(guide, 0, 'Откройте принятое изменение:', 'Прочитайте:');
    },
  ],
  [
    'action 1 keeps written content',
    (guide) => {
      replaceAction(guide, 0, 'уже написанное сохраните', 'начните заново');
    },
  ],
  [
    'action 1 creates a missing file',
    (guide) => {
      replaceAction(guide, 0, 'если файла нет, создайте его из шаблона. ');
    },
  ],
  [
    'action 1 leaves other files untouched',
    (guide) => {
      replaceAction(guide, 0, 'Остальные файлы и код не меняйте.');
    },
  ],
  [
    'action 2 SemVer rule',
    (guide) => {
      replaceAction(
        guide,
        1,
        /MAJOR — несовместимые изменения, MINOR — новые возможности с сохранением совместимости, PATCH — исправления с сохранением совместимости/u,
        'MAJOR, MINOR, PATCH',
      );
    },
  ],
  [
    'action 2 reads SHA from HEAD',
    (guide) => {
      replaceAction(guide, 1, '<code>git rev-parse HEAD</code>', '<code>git log</code>');
    },
  ],
  [
    'action 2 clones with history',
    (guide) => {
      replaceAction(
        guide,
        1,
        'git clone &lt;папка кода&gt; &lt;временная папка&gt;',
        'cp -r &lt;папка кода&gt; &lt;временная папка&gt;',
      );
    },
  ],
  [
    'action 2 tags chosen version in temporary copy',
    (guide) => {
      replaceAction(
        guide,
        1,
        'git tag -a v&lt;версия&gt; -m "limit-credit-amount &lt;версия&gt;"',
        'git tag',
      );
    },
  ],
  [
    'action 2 cancels the release commit',
    (guide) => {
      replaceAction(guide, 1, /git revert --no-edit &lt;FULL_SHA&gt;/u, 'git undo');
    },
  ],
  [
    'action 2 merge commit names mainline',
    (guide) => {
      replaceAction(
        guide,
        1,
        /Для merge-коммита \(слияние в main, как MR\):/u,
        'Если коммит необычный:',
      );
    },
  ],
];

const actionRehearsalCases = (): SabotageCase[] => [
  [
    'action 2 merge uses -m 1',
    (guide) => {
      replaceAction(guide, 1, '-m 1 ', '');
    },
  ],
  [
    'action 2 runs the practicum check',
    (guide) => {
      replaceAction(guide, 1, 'npm run check', 'npm test');
    },
  ],
  [
    'action 2 stops npm run dev before the next step',
    (guide) => {
      replaceAction(guide, 1, 'остановите <code>npm run dev</code> перед следующим шагом. ');
    },
  ],
  [
    'action 3 asks for the return condition',
    (guide) => {
      replaceAction(
        guide,
        2,
        'условие возврата — наблюдаемое отклонение, при котором возвращаетесь',
        'условие',
      );
    },
  ],
  [
    'action 2 cancels the commit, not a faulty edit',
    (guide) => {
      replaceAction(guide, 1, 'Отмените его коммит:', 'Отмените ошибочную правку:');
    },
  ],
  [
    'action 2 drops the limited decision everywhere',
    (guide) => {
      replaceAction(
        guide,
        1,
        'Команды, вывод и результат запишите',
        'Можно ограничить выпуск. Команды запишите',
      );
    },
  ],
  [
    'action 3 records into release.md',
    (guide) => {
      replaceAction(guide, 2, 'Запишите в <code>release.md</code> версию', 'Запишите версию');
    },
  ],
  [
    'action 3 names the learning environment in words',
    (guide) => {
      replaceAction(guide, 2, 'учебную среду словами', 'среду');
    },
  ],
  [
    'action 3 links verification relative to release',
    (guide) => {
      replaceAction(
        guide,
        2,
        '<code>verification.md</code> относительно <code>release.md</code>',
        '<code>verification.md</code>',
      );
    },
  ],
  [
    'action 3 ties pre-release checks to this commit',
    (guide) => {
      replaceAction(guide, 2, 'проверки до выпуска на этом коммите, ');
    },
  ],
  [
    'action 3 says there is no real release environment',
    (guide) => {
      replaceAction(guide, 2, 'Учебные события вымышлены, настоящей среды выпуска нет. ');
    },
  ],
];

const actionRecordCases = (): SabotageCase[] => [
  [
    'action 3 makes AI optional and keeps the person deciding',
    (guide) => {
      replaceAction(
        guide,
        2,
        /Модель \(ИИ\) можно не использовать:.*$/mu,
        'Модель (ИИ) готовит черновик.',
      );
    },
  ],
  [
    'action 3 keeps the human decision boundary',
    (guide) => {
      replaceAction(guide, 2, 'решение принимает человек', 'решение принимает модель');
    },
  ],
  [
    'action 4 gives the task question and observation',
    (guide) => {
      replaceAction(guide, 3, taskQuestion, 'Вопрос задания: что делать?');
    },
  ],
  [
    'action 4 asks to compare with the requirement and decide',
    (guide) => {
      replaceAction(
        guide,
        3,
        'Сверьте наблюдение с принятым требованием и решите: продолжать выпуск или остановить и вернуться. ',
      );
    },
  ],
  [
    'action 4 keeps the example apart',
    (guide) => {
      replaceAction(guide, 3, 'Схема и пример — о другом выпуске; их строки не переносите. ');
    },
  ],
  [
    'action 4 records the post-release decision and owner',
    (guide) => {
      replaceAction(
        guide,
        3,
        'Запишите в <code>release.md</code> проверку после выпуска, основание из требования, кто и что решил.',
        'Запишите что-нибудь.',
      );
    },
  ],
];

const actionTailCases = (): SabotageCase[] => [
  [
    'action 5 checks the record form in OpenSpec',
    (guide) => {
      replaceAction(guide, 4, 'Проверьте форму записи в OpenSpec:', 'Проверьте запись:');
    },
  ],
  [
    'action 5 keeps the full validate command',
    (guide) => {
      replaceAction(
        guide,
        4,
        'npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta',
        'npm exec openspec -- validate',
      );
    },
  ],
  [
    'action 5 names the expected valid result',
    (guide) => {
      replaceAction(guide, 4, 'Change &#39;limit-credit-amount&#39; is valid', 'valid');
    },
  ],
  [
    'steps follow the life order',
    (guide) => {
      const actions = step(guide).actions;
      [actions[1], actions[2]] = [actions[2]!, actions[1]!];
    },
  ],
  [
    'action 1 links the intent HTML page',
    (guide) => {
      replaceAction(
        guide,
        0,
        'examples/credit-calculator-intents/intent-2-credit-limit.html',
        'examples/credit-calculator-intents/README.html',
      );
    },
  ],
  [
    'action 1 links the direct markdown',
    (guide) => {
      replaceAction(
        guide,
        0,
        'examples/credit-calculator-intents/intent-2-credit-limit.md',
        'examples/credit-calculator-intents/README.md',
      );
    },
  ],
  [
    'action 1 does not link the intent README',
    (guide) => {
      replaceAction(
        guide,
        0,
        '<a href="examples/credit-calculator-intents/intent-2-credit-limit.md" download>Скачать .md</a>',
        '<a href="examples/credit-calculator-intents/README.md">README</a>',
      );
    },
  ],
];

export const releaseActionSabotageCases = (): SabotageCase[] => [
  ...actionSetupCases(),
  ...actionRehearsalCases(),
  ...actionRecordCases(),
  ...actionTailCases(),
];
