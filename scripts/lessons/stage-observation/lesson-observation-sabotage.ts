import type { SabotageCase } from '../lesson-test-support.ts';
import {
  exampleQuestion,
  exampleSeparation,
  personalData,
  taskData,
  taskQuestion,
  templateSeparation,
} from './lesson-observation-contract.ts';

const replaceExample = (
  name: string,
  pattern: string | RegExp,
  replacement: string,
): SabotageCase => [
  name,
  (guide) => {
    const example = guide.steps[0]!.example!;
    example.content = example.content.replace(pattern, replacement);
  },
];

const replaceTemplate = (
  name: string,
  pattern: string | RegExp,
  replacement: string,
): SabotageCase => [
  name,
  (guide) => {
    const template = guide.steps[0]!.examples![0]!;
    template.content = template.content.replace(pattern, replacement);
  },
];

const replaceAction = (
  name: string,
  index: number,
  pattern: string | RegExp,
  replacement: string,
): SabotageCase => [
  name,
  (guide) => {
    const action = guide.steps[0]!.actions[index]!;
    guide.steps[0]!.actions[index] = action.replace(pattern, replacement);
  },
];

const exampleSabotageCases = (): SabotageCase[] => [
  ['goal', (guide) => (guide.summary = '')],
  ['example', (guide) => delete guide.steps[0]!.example],
  replaceExample('example fictional marker', 'события и числа вымышлены', 'события вымышлены'),
  replaceExample('example fictional numbers marker', '(учебные числа, вымышлены)', ''),
  replaceExample('example question', exampleQuestion, ''),
  replaceExample('example separation', exampleSeparation, ''),
  replaceExample(
    'example basis',
    'Основание записи: результат и мера взяты из замысла этапа 01, а не из ответа модели или кода.',
    '',
  ),
  replaceExample('example baseline gap', /^Значение до: .*$/mu, 'Значение до: 7%.'),
  replaceExample('example alternative explanation', /^Другое объяснение: .*$/mu, ''),
  replaceExample('example decision', /^Решение: доработать\.$/mu, ''),
  replaceExample('example new intent', /^Новый замысел: .*$/mu, ''),
  replaceExample('example human decision owner', /^Решение принял: .*$/mu, ''),
];

const templateSabotageCases = (): SabotageCase[] => [
  ['template', (guide) => (guide.steps[0]!.examples = [])],
  replaceTemplate('template task question', taskQuestion, ''),
  replaceTemplate('template task data', taskData, ''),
  replaceTemplate('template separation', templateSeparation, ''),
  replaceTemplate(
    'template ready answer',
    'Решение: <оставить | доработать | вернуть>.',
    'Решение: вернуть.',
  ),
  replaceTemplate(
    'template gives away the reason',
    'Другое объяснение: <какая ещё причина могла изменить число>; проверить: <чем проверить>.',
    'Другое объяснение: система банка могла поднять минимальный лимит; проверить: сверка.',
  ),
  replaceTemplate(
    'template invents baseline',
    'Значение до: <число из замысла; если числа нет — что записать и как получить>.',
    'Значение до: 7%.',
  ),
  replaceTemplate(
    'template closes the baseline gap with ready words',
    'Значение до: <число из замысла; если числа нет — что записать и как получить>.',
    'Значение до: в замысле нет — пробел; получить: снять по журналу.',
  ),
  [
    'template says to overwrite the file',
    (guide) => {
      guide.steps[0]!.examples![0]!.label = 'Шаблон · observation.md (скопируйте в файл)';
    },
  ],
  replaceTemplate(
    'template loses the human decision placeholder',
    'Решение принял: <человек: роль и имя>.',
    'Решение принял: ИИ.',
  ),
  replaceTemplate(
    'template loses the alternative explanation field',
    /^Другое объяснение: .*$/mu,
    '',
  ),
];

const taskSabotageCases = (): SabotageCase[] => [
  replaceAction(
    'task question is missing from actions',
    2,
    taskQuestion,
    'Вопрос задания без формулировки.',
  ),
  [
    'actions put validation before opening',
    (guide) => {
      const actions = guide.steps[0]!.actions;
      guide.steps[0]!.actions = [actions[4]!, ...actions.slice(0, 4)];
    },
  ],
  replaceAction('task loses the data', 2, 'Данные задания — в шаблоне.', ''),
  replaceTemplate('template loses the data', taskData, ''),
  replaceAction(
    'task loses the alternative explanation',
    2,
    'Запишите, что увидели, и назовите хотя бы одно другое объяснение отклонения и чем его проверить.',
    '',
  ),
  replaceAction('task loses the personal data phrase', 1, personalData, ''),
  replaceAction(
    'task loses the baseline gap instruction',
    1,
    'если числа там нет, запишите пробел и назовите, как его получить, число не придумывайте',
    '',
  ),
  replaceAction(
    'task loses the OpenSpec validation',
    4,
    'npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta',
    'npm exec openspec -- validate',
  ),
  [
    'a lookalike host replaces the metrics source',
    (guide) => {
      const step = guide.steps[0];
      if (!step?.links) throw new Error('Missing observation links');
      step.links = step.links.map(([label, href]) => [
        label,
        href.replace('opentelemetry.io', 'other-opentelemetry.io'),
      ]);
    },
  ],
  [
    'task loses the official sources',
    (guide) => {
      guide.steps[0]!.links = [];
    },
  ],
  [
    'roles lose the human owner',
    (guide) => {
      guide.roles = ['Модель (ИИ) готовит черновик.', 'Модель готовит черновик.'];
    },
  ],
  [
    'roles lose the AI boundary',
    (guide) => {
      guide.roles = [
        'Владелец продукта решает, оставить изменение, доработать или вернуть; аналитик и разработчик готовят обезличенные данные.',
        'Модель меняет файлы сама.',
      ];
    },
  ],
  ['task', (guide) => (guide.steps[0]!.actions = [])],
  ['self-check', (guide) => (guide.check = guide.check.slice(0, 2))],
  [
    'self-check question changed',
    (guide) => (guide.check[2] = { ...guide.check[2]!, text: 'Всё ли хорошо?' }),
  ],
  ['worked answer', (guide) => (guide.checkAnswer = '')],
  [
    'worked answer speaks about the example',
    (guide) => {
      guide.checkAnswer = (guide.checkAnswer ?? '').replace('В задании', 'В примере');
    },
  ],
  ['result file', (guide) => (guide.output = 'done')],
];

export const observationSabotageCases = (): SabotageCase[] => [
  ...exampleSabotageCases(),
  ...templateSabotageCases(),
  ...taskSabotageCases(),
];
