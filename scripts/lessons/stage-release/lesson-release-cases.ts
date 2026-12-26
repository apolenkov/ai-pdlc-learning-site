import { replaceCheckText } from '../lesson-contract-common.ts';
import type { SabotageCase } from '../lesson-test-support.ts';
import { releaseActionSabotageCases } from './lesson-release-action-cases.ts';
import {
  editAnswer,
  editAnswerText,
  replaceExample,
  replaceTemplate,
  rolesOf,
  setTemplate,
  step,
  template,
  templateBlock,
} from './lesson-release-case-helpers.ts';
import {
  exampleCommit,
  exampleQuestion,
  expectedFromRequirement,
  learningEnvironment,
  taskQuestion,
} from './lesson-release-contract.ts';

// Self-check items are numbered from one in the case titles; guide.check holds them zero-based.
const CHECK_ITEM_1 = 0;
const CHECK_ITEM_2 = 1;
const CHECK_ITEM_3 = 2;
const CHECK_ITEM_4 = 3;
const CHECK_ITEM_5 = 4;

const frameCases = (): SabotageCase[] => [
  ['goal', (guide) => Object.assign(guide, { summary: '' })],
  ['example', (guide) => delete step(guide).example],
  ['template', (guide) => (step(guide).examples = [])],
  ['result file', (guide) => Object.assign(guide, { output: 'done' })],
];

const exampleHeaderCases = (): SabotageCase[] => [
  [
    'example title',
    (guide) => {
      replaceExample(guide, /^# Release: limit-credit-amount$/mu, '# Release');
    },
  ],
  [
    'example learning environment',
    (guide) => {
      replaceExample(guide, learningEnvironment, 'Учебный пример: события. ');
    },
  ],
  [
    'example accepted requirement basis',
    (guide) => {
      replaceExample(guide, expectedFromRequirement, 'Основание решения: ответ модели.');
    },
  ],
  [
    'example question',
    (guide) => {
      replaceExample(guide, exampleQuestion);
    },
  ],
];

const exampleSubjectCases = (): SabotageCase[] => [
  [
    'example subject',
    (guide) => {
      replaceExample(
        guide,
        'проверка после выпуска прошла без отклонений',
        'проверка нашла отклонение',
      );
    },
  ],
  [
    'example SemVer version',
    (guide) => {
      replaceExample(guide, 'Версия: 1.4.0 по SemVer (MAJOR.MINOR.PATCH).', 'Версия: 1.4.0.');
    },
  ],
  [
    'example full commit SHA',
    (guide) => {
      replaceExample(guide, exampleCommit, '4f2c9a1');
    },
  ],
];

const exampleFieldsCases = (): SabotageCase[] => [
  [
    'example environment is named in words',
    (guide) => {
      replaceExample(guide, /^Среда: .*\.$/mu, 'Среда: .');
    },
  ],
  [
    'example verification link',
    (guide) => {
      replaceExample(
        guide,
        /^До выпуска: \[verification\.md\]\(verification\.md\)/mu,
        'До выпуска: verification.md',
      );
    },
  ],
  [
    'example post-release check',
    (guide) => {
      replaceExample(guide, /^После выпуска: .*\n/mu);
    },
  ],
  [
    'example draft',
    (guide) => {
      replaceExample(guide, /^Черновик записи: .*\n/mu);
    },
  ],
];

const exampleOwnerCases = (): SabotageCase[] => [
  [
    'example human decision owner',
    (guide) => {
      replaceExample(
        guide,
        'Решение принял: владелец продукта «Кредитный калькулятор».',
        'Решение принял: ИИ.',
      );
    },
  ],
  [
    'example observable return condition',
    (guide) => {
      replaceExample(
        guide,
        /^Условие возврата: если после выпуска/mu,
        'Условие возврата: если что-то',
      );
    },
  ],
];

const exampleChoiceCases = (): SabotageCase[] => [
  [
    'example tested return method',
    (guide) => {
      replaceExample(guide, /^Способ вернуться проверен до выпуска: .*\n/mu);
    },
  ],
  [
    'example decision',
    (guide) => {
      replaceExample(guide, 'Решение: продолжить выпуск.', 'Решение: выпустить.');
    },
  ],
  [
    'example no limited decision',
    (guide) => {
      replaceExample(guide, 'продолжить выпуск', 'ограничить');
    },
  ],
];

const templateHeaderCases = (): SabotageCase[] => [
  [
    'template title',
    (guide) => {
      replaceTemplate(guide, /^# Release: limit-credit-amount$/mu, '# Release');
    },
  ],
  [
    'template learning environment',
    (guide) => {
      replaceTemplate(guide, learningEnvironment, 'Учебный пример: события. ');
    },
  ],
  [
    'template task question',
    (guide) => {
      replaceTemplate(guide, taskQuestion);
    },
  ],
  [
    'template ready basis',
    (guide) => {
      replaceTemplate(
        guide,
        'Основание решения: <какое принятое требование обосновывает решение>.',
        expectedFromRequirement,
      );
    },
  ],
];

const templateReadyCases = (): SabotageCase[] => [
  [
    'template ready version',
    (guide) => {
      replaceTemplate(guide, '<версия по SemVer: MAJOR.MINOR.PATCH>', '1.4.0');
    },
  ],
  [
    'template ready commit',
    (guide) => {
      replaceTemplate(guide, '<полный SHA из git rev-parse HEAD>', exampleCommit);
    },
  ],
  [
    'template ready environment',
    (guide) => {
      replaceTemplate(guide, '<учебная среда словами>', 'учебная — локальный запуск');
    },
  ],
];

const templateChecksCases = (): SabotageCase[] => [
  [
    'template ready pre-release checks',
    (guide) => {
      replaceTemplate(
        guide,
        '<какие проверки пройдены на этом коммите>',
        'границы суммы пройдены на этом коммите',
      );
    },
  ],
  [
    'template ready post-release check',
    (guide) => {
      replaceTemplate(
        guide,
        '<что проверено в учебной среде после выпуска и какой результат>',
        'отклонений нет',
      );
    },
  ],
];

const templateDraftCases = (): SabotageCase[] => [
  [
    'template ready draft',
    (guide) => {
      replaceTemplate(
        guide,
        '<кто готовил черновик и по каким фактам; или «без черновика»>',
        'ИИ по вашим фактам и шаблону',
      );
    },
  ],
  [
    'template ready decision owner',
    (guide) => {
      replaceTemplate(guide, '<человек: роль и имя>', 'владелец продукта');
    },
  ],
  [
    'template ready return condition',
    (guide) => {
      replaceTemplate(
        guide,
        '<наблюдаемое отклонение, при котором возвращаемся>',
        'неверный ввод считает вместо ошибки',
      );
    },
  ],
];

const templateReturnCases = (): SabotageCase[] => [
  [
    'template ready return commands',
    (guide) => {
      replaceTemplate(guide, '<команды и что они показали>', 'git tag -a v1.4.0 -m "release"');
    },
  ],
  [
    'template ready decision',
    (guide) => {
      replaceTemplate(
        guide,
        '<продолжить выпуск | остановить и вернуться>',
        'остановить и вернуться',
      );
    },
  ],
];

const templateHintCases = (): SabotageCase[] => [
  [
    'template diagnosis hint',
    (guide) => {
      setTemplate(
        guide,
        `${template(guide)}\nПредмет задания: выпуск limit-credit-amount, проверка после выпуска нашла отклонение.`,
      );
    },
  ],
  [
    'template repeats example separation',
    (guide) => {
      setTemplate(
        guide,
        `${template(guide)}\nСхема и пример разбирают другой выпуск — прошедший без отклонений; в свой файл их строки не переносите.`,
      );
    },
  ],
  [
    'template repeats boundaries',
    (guide) => {
      setTemplate(guide, `${template(guide)}\nграницы суммы 10 000 и 100 000 000 ₽`);
    },
  ],
];

const templateFileCases = (): SabotageCase[] => [
  [
    'template placeholders reduced',
    (guide) => {
      setTemplate(guide, template(guide).replaceAll(/<[^>\n]+>/gu, '...'));
    },
  ],
  [
    'template limited decision',
    (guide) => {
      replaceTemplate(guide, 'продолжить выпуск', 'ограничить');
    },
  ],
  [
    'template says to overwrite the file',
    (guide) => {
      templateBlock(guide).label = 'Шаблон · release.md (скопируйте в файл)';
    },
  ],
  [
    'template label does not supplement the file',
    (guide) => {
      templateBlock(guide).label = 'Шаблон · release.md';
    },
  ],
];

const selfCheckCountCases = (): SabotageCase[] => [
  [
    'self-check count',
    (guide) => Object.assign(guide, { check: guide.check.slice(0, CHECK_ITEM_5) }),
  ],
  [
    'self-check item 1',
    (guide) => {
      replaceCheckText(guide, CHECK_ITEM_1, (text) => text.replace('версия по SemVer', 'версия'));
    },
  ],
  [
    'self-check item 2',
    (guide) => {
      replaceCheckText(guide, CHECK_ITEM_2, (text) =>
        text.replace('привязаны к коммиту', 'привязаны'),
      );
    },
  ],
];

const selfCheckItemsCases = (): SabotageCase[] => [
  [
    'self-check item 3',
    (guide) => {
      replaceCheckText(
        guide,
        CHECK_ITEM_3,
        () => 'Условие возврата названо, а способ вернуться проверен до выпуска?',
      );
    },
  ],
  [
    'self-check item 4',
    (guide) => {
      replaceCheckText(guide, CHECK_ITEM_4, (text) =>
        text.replace('его принял человек', 'его принял ИИ'),
      );
    },
  ],
  [
    'self-check item 5',
    (guide) => {
      replaceCheckText(
        guide,
        CHECK_ITEM_5,
        () => 'Учебная среда названа словами, а события вымышлены?',
      );
    },
  ],
];

const rolesCases = (): SabotageCase[] => [
  ['roles', (guide) => Object.assign(guide, { roles: [] })],
  [
    'human owner role',
    (guide) => {
      rolesOf(guide)[0] = 'Аналитик подтверждает требования; разработчик запускает сервис.';
    },
  ],
  [
    'AI optional and limited to a draft',
    (guide) => {
      rolesOf(guide)[1] = 'Модель (ИИ) готовит черновик и сама подтверждает выпуск.';
    },
  ],
];

const workedAnswerCases = (): SabotageCase[] => [
  ['worked answer', (guide) => Object.assign(guide, { checkAnswer: '' })],
  ['worked answer speaks about the task', editAnswerText('В задании', 'В примере')],
  ['worked answer stops and goes back', editAnswerText('остановить и вернуться', 'продолжить')],
  ['worked answer names the new commit', editAnswerText('новым коммитом', 'старой записью')],
  ['worked answer runs npm run check', editAnswerText('npm run check', 'npm test')],
  ['worked answer runs npm run dev', editAnswerText('npm run dev', 'npm start')],
  ['worked answer says a person decides', editAnswerText('принимает человек', 'принимает модель')],
  ['worked answer names SemVer', editAnswer((answer) => answer.replaceAll('SemVer', 'версии'))],
  [
    'worked answer drops the limited decision',
    editAnswerText('принимает человек', 'принимает человек; можно ограничить'),
  ],
];

const goalCases = (): SabotageCase[] => [
  [
    'goal names both decisions',
    (guide) =>
      Object.assign(guide, {
        summary: guide.summary.replace('остановить его и вернуться', 'выпустить'),
      }),
  ],
  [
    'goal drops the limited decision',
    (guide) => Object.assign(guide, { summary: `${guide.summary} Можно ограничить.` }),
  ],
];

const resultCases = (): SabotageCase[] => [
  [
    'result names both decisions',
    (guide) =>
      Object.assign(guide, {
        output: guide.output.replace('продолжить выпуск или остановить и вернуться', 'решение'),
      }),
  ],
  [
    'result drops the limited decision',
    (guide) => Object.assign(guide, { output: `${guide.output} Ограничить.` }),
  ],
];

export const releaseLessonSabotageCases = (): SabotageCase[] => [
  ...frameCases(),
  ...exampleHeaderCases(),
  ...exampleSubjectCases(),
  ...exampleFieldsCases(),
  ...exampleOwnerCases(),
  ...exampleChoiceCases(),
  ...templateHeaderCases(),
  ...templateReadyCases(),
  ...templateChecksCases(),
  ...templateDraftCases(),
  ...templateReturnCases(),
  ...templateHintCases(),
  ...templateFileCases(),
  ...releaseActionSabotageCases(),
  ...selfCheckCountCases(),
  ...selfCheckItemsCases(),
  ...rolesCases(),
  ...workedAnswerCases(),
  ...goalCases(),
  ...resultCases(),
];
