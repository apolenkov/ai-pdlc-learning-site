import { type GuideShape, replaceCheckText } from '../lesson-contract-common.ts';
import type { SabotageCase } from '../lesson-test-support.ts';
import { fullRevision, revisitCondition, taskQuestion } from './lesson-testing-contract.ts';

const step = (guide: GuideShape) => guide.steps[0]!;
const example = (guide: GuideShape) => step(guide).example!.content;
const setExample = (guide: GuideShape, content: string) => {
  step(guide).example!.content = content;
};
const template = (guide: GuideShape) => step(guide).examples![0]!.content;
const setTemplate = (guide: GuideShape, content: string) => {
  step(guide).examples![0]!.content = content;
};

const replaceExample = (guide: GuideShape, from: string | RegExp, to = '') => {
  setExample(guide, example(guide).replace(from, to));
};
const replaceTemplate = (guide: GuideShape, from: string | RegExp, to = '') => {
  setTemplate(guide, template(guide).replace(from, to));
};

const frameCases = (): SabotageCase[] => [
  ['goal', (guide) => (guide.summary = '')],
  ['example', (guide) => delete step(guide).example],
];

const exampleCases = (): SabotageCase[] => [
  [
    'example marks the revision and run as invented',
    (guide) => {
      replaceExample(guide, /^Ревизия и прогон учебные, вымышлены; SHA полный, 40 знаков\.\n/mu);
    },
  ],
  [
    'example uses a short revision',
    (guide) => {
      setExample(guide, example(guide).replaceAll(fullRevision, '4f2c9a1'));
    },
  ],
  [
    'example requirement path',
    (guide) => {
      replaceExample(
        guide,
        'Требование: openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md.',
      );
    },
  ],
  [
    'example six columns',
    (guide) => {
      replaceExample(
        guide,
        '| Требование | Условие | Данные | Ожидаемый результат | Где проверяется | Итог на ревизии |',
        '| Требование | Условие | Данные | Ожидаемый результат | Где проверяется |',
      );
    },
  ],
  [
    'example expected result column',
    (guide) => {
      replaceExample(guide, 'Ожидаемый результат', 'Результат');
    },
  ],
  [
    'example boundary row',
    (guide) => {
      replaceExample(guide, /^\| Диапазон суммы \| Верхняя граница включена.*\n/mu);
    },
  ],
  [
    'example successful calculation',
    (guide) => {
      setExample(guide, example(guide).replace(/^\| Диапазон суммы \| .*ошибки нет.*\n/gmu, ''));
    },
  ],
  [
    'example invalid input row',
    (guide) => {
      replaceExample(guide, /^\| Диапазон суммы \| Неверный ввод: ниже минимума.*\n/mu);
    },
  ],
  [
    'example intentional error line',
    (guide) => {
      replaceExample(guide, /^Одной правкой внести намеренную ошибку в код.*\n/mu);
    },
  ],
  [
    'example intentional error heading',
    (guide) => {
      replaceExample(guide, '## Намеренная ошибка в коде', '## Проверка');
    },
  ],
  [
    'example external failure row',
    (guide) => {
      replaceExample(guide, /^\| Диапазон суммы \| Сбой системы банка.*\n/mu);
    },
  ],
  [
    'example external failure place',
    (guide) => {
      replaceExample(guide, '— (после ответа владельца продукта)', 'вручную');
    },
  ],
  [
    'example revisit condition',
    (guide) => {
      replaceExample(guide, revisitCondition);
    },
  ],
];

const templateCases = (): SabotageCase[] => [
  ['template', (guide) => (step(guide).examples = [])],
  [
    'template task question',
    (guide) => {
      replaceTemplate(guide, taskQuestion);
    },
  ],
  [
    'template says to overwrite the file',
    (guide) => {
      step(guide).examples![0]!.label = 'Шаблон · verification.md (скопируйте в файл)';
    },
  ],
  [
    'template expected result placeholder',
    (guide) => {
      setTemplate(
        guide,
        template(guide).replaceAll('<ожидаемый результат из требования>', '<ожидаемый результат>'),
      );
    },
  ],
  [
    'template check place',
    (guide) => {
      setTemplate(guide, template(guide).replaceAll('вручную', '').replaceAll('автотест', ''));
    },
  ],
  [
    'template failure row',
    (guide) => {
      replaceTemplate(guide, /^\| <название требования> \| <условие: сбой системы банка>.*\n/mu);
    },
  ],
  [
    'template missing automated test fallback',
    (guide) => {
      replaceTemplate(
        guide,
        'Если тест не упал, автотеста на это поведение нет: записать это и проверить вручную.',
      );
    },
  ],
  [
    'template repeats the example boundaries',
    (guide) => {
      setTemplate(
        guide,
        template(guide).replace(
          taskQuestion,
          `${taskQuestion}\nСхема и пример — о другой части изменения — границы суммы 10 000 и 100 000 000 ₽ включительно; их строки не переносите.`,
        ),
      );
    },
  ],
];

const actionCases = (): SabotageCase[] => [
  [
    'task question is missing from actions',
    (guide) => {
      step(guide).actions[1] = step(guide).actions[1]!.replace(
        /Вопрос задания:.*?Схема и пример — о другой части изменения/u,
        'Схема и пример — о другой части изменения',
      );
    },
  ],
  [
    'task tells the learner not to touch the code at all',
    (guide) => {
      step(guide).actions[1] = step(guide).actions[1]!.replace(
        'Остальные файлы и код пока не меняйте.',
        'Остальные файлы и код не меняйте.',
      );
    },
  ],
  [
    'task loses the test run summary instruction',
    (guide) => {
      step(guide).actions[3] = step(guide).actions[3]!.replace(
        'В столбец итога в <code>verification.md</code> запишите итоговую строку прогона, а не весь вывод.',
        'Сохраните вывод.',
      );
    },
  ],
  [
    'task uses the old sabotage wording',
    (guide) => {
      step(guide).actions[4] = step(guide).actions[4]!.replace(
        'Проверьте намеренную ошибку в коде: одной временной правкой сломайте в коде очистку одного результата',
        'Проверьте тест порчей: одной правкой испортите в коде очистку одного результата',
      );
    },
  ],
  [
    'task loses the missing automated test fallback',
    (guide) => {
      step(guide).actions[4] = step(guide).actions[4]!.replace(
        'Если тест не упал, автотеста на это поведение нет: ',
        '',
      );
    },
  ],
  [
    'task loses the OpenSpec validation',
    (guide) => {
      step(guide).actions[4] = step(guide).actions[4]!.replace(
        /npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta/u,
        'npm exec openspec -- validate',
      );
    },
  ],
  ['task', (guide) => (step(guide).actions = [])],
];

const selfCheckCases = (): SabotageCase[] => [
  ['self-check', (guide) => (guide.check = guide.check.slice(0, 2))],
  [
    'self-check item 1',
    (guide) => {
      replaceCheckText(guide, 0, (text) => text.replace('требование, условие', 'требование'));
    },
  ],
  [
    'self-check item 2',
    (guide) => {
      replaceCheckText(guide, 1, (text) =>
        text.replace(' и для выполняемых проверок указано', ' и указано'),
      );
    },
  ],
  [
    'self-check item 3',
    (guide) => {
      replaceCheckText(
        guide,
        2,
        () =>
          'Названы границы 10 000 и 100 000 000 ₽ включительно, неверный ввод и сбой системы банка?',
      );
    },
  ],
  [
    'self-check item 4',
    (guide) => {
      replaceCheckText(guide, 3, (text) => text.replace('внешней системы', 'системы'));
    },
  ],
  [
    'self-check item 5',
    (guide) => {
      replaceCheckText(
        guide,
        4,
        () =>
          'Описана ли порча теста: одной правкой испортить код, увидеть падение теста и вернуть правку?',
      );
    },
  ],
  [
    'roles miss the AI draft boundary',
    (guide) => ((guide as GuideShape & { roles?: string[] }).roles = []),
  ],
  ['worked answer', (guide) => (guide.checkAnswer = '')],
  [
    'worked answer misses the missing automated test branch',
    (guide) =>
      (guide.checkAnswer = guide.checkAnswer!.replace('; если тест не упал', '. Если тест упал')),
  ],
  ['result file', (guide) => (guide.output = 'done')],
  [
    'result misses the intentional code error',
    (guide) =>
      (guide.output = guide.output.replace(
        'намеренная ошибка в коде описана',
        'порча теста описана',
      )),
  ],
];

export const testingLessonSabotageCases = (): SabotageCase[] => [
  ...frameCases(),
  ...exampleCases(),
  ...templateCases(),
  ...actionCases(),
  ...selfCheckCases(),
];
