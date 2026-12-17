import assert from 'node:assert/strict';

import { assertLessonFrame, section, type GuideShape } from './lesson-contract-common.ts';

export const verificationFile = 'openspec/changes/limit-credit-amount/verification.md';
export const expectedFromRequirement =
  'Ожидаемый результат берём из принятого требования, а не из ответа модели или кода.';
export const taskQuestion =
  'Вопрос задания: что происходит с результатами при ошибке после успеха и после исправления?';
export const exampleQuestion =
  'Вопрос примера: какие проверки доказывают границы суммы 10 000 и 100 000 000 ₽ включительно?';
export const revisitCondition =
  'Пересмотреть, если: изменится ревизия кода или принятое требование, а также когда владелец продукта ответит про сбой системы банка.';
const tableHeader =
  '| Требование | Условие | Данные | Ожидаемый результат | Где проверяется | Итог на ревизии |';

const assertPlanLines = (content: string, template: boolean): void => {
  assert.match(content, /^# Verification: limit-credit-amount$/mu, 'plan title');
  assert.ok(
    content.includes(expectedFromRequirement),
    'expected result comes from the requirement',
  );
  assert.ok(
    content.includes(
      'Требование: openspec/changes/limit-credit-amount/specs/credit-calculator/spec.md.',
    ),
    'requirement path is named',
  );
  assert.match(
    content,
    template ? /^Ревизия: <полный SHA из git rev-parse HEAD>\.$/mu : /^Ревизия: 4f2c9a1\.$/mu,
    'revision is named',
  );
  assert.match(content, /^## Проверки$/mu, 'checks section');
  assert.ok(
    content.includes(tableHeader),
    'table columns requirement, condition, data, result, place, outcome',
  );
  assert.match(content, /^## Порча теста$/mu, 'test sabotage section');
  assert.match(content, /Одной правкой/u, 'one-edit sabotage');
  assert.match(content, /падает/u, 'the test fails');
  assert.match(content, /Вернуть правку/u, 'the edit is reverted');
  assert.match(content, /^Пересмотреть, если: .+$/mu, 'real reconsideration condition');
  assert.ok(
    content.includes(revisitCondition),
    'revisit condition names revision, requirement and owner answer',
  );
  for (const value of [
    '10 000',
    '100 000 000',
    'неверный ввод',
    'сбой системы банка',
    'вопрос владельцу продукта',
  ]) {
    assert.match(content, new RegExp(value, 'iu'), `required content: ${value}`);
  }
  assert.match(content, /автотест/iu, 'automatic test named');
  assert.match(content, /вручную/u, 'manual check named');
};

const assertExample = (content: string): void => {
  assertPlanLines(content, false);
  assert.ok(content.includes(exampleQuestion), 'example names its own question');
  assert.match(
    content,
    /^Проверяемая часть: границы суммы кредита\.$/mu,
    'example covers the amount part',
  );
  assert.match(
    content,
    /^Шаблон и задание разбирают другую часть изменения; в свой файл строки примера не переносите\.$/mu,
    'example keeps the task apart',
  );
  const checks = section(content, 'Проверки');
  for (const expected of [
    '| Диапазон суммы | Нижняя граница включена | 10 000 ₽; 0%; 1 месяц | Платёж 10 000 ₽, ошибки нет | автотест | проходит, 4f2c9a1 |',
    '| Диапазон суммы | Верхняя граница включена | 100 000 000 ₽; 0%; 1 месяц | Платёж 100 000 000 ₽, ошибки нет | автотест | проходит, 4f2c9a1 |',
    '| Диапазон суммы | Неверный ввод: ниже минимума | 9 999 ₽; 0%; 12 месяцев | Ошибка и «—» вместо каждого результата | автотест | проходит, 4f2c9a1 |',
    '| Диапазон суммы | Неверный ввод: выше максимума | 100 000 001 ₽; 0%; 12 месяцев | Ошибка и «—» вместо каждого результата | вручную, npm run dev | проходит, 4f2c9a1 |',
    '| Диапазон суммы | Сбой системы банка | система банка недоступна | Требованиями не задано: вопрос владельцу продукта; проверку не выполняем | вручную | открытый вопрос |',
  ])
    assert.ok(checks.includes(expected), `example row: ${expected}`);
  assert.match(
    content,
    /^Одной правкой ослабить нижнюю границу: 10 000 ₽ начинает отклоняться\. Автотест на 10 000 ₽ падает\. Вернуть правку — тест снова проходит\.$/mu,
    'example sabotage is concrete',
  );
};

const assertTemplate = (content: string): void => {
  assertPlanLines(content, true);
  assert.match(
    content,
    /^Проверяемая часть: <очистка результатов при ошибке после успеха и восстановление после исправления>\.$/mu,
    'template names the task part',
  );
  assert.ok(content.includes(taskQuestion), 'template names the task question');
  assert.match(
    content,
    /^Схема и пример разбирают другую часть изменения — границы суммы 10 000 и 100 000 000 ₽ включительно; в свой файл их строки не переносите\.$/mu,
    'template keeps the example apart',
  );
  assert.match(
    content,
    /^\| <название требования> \| <условие> \|/mu,
    'template has a fill-in row',
  );
  assert.match(
    content,
    /^\| <название требования> \| <условие: неверный ввод> \|/mu,
    'template asks for an invalid input row',
  );
  assert.match(
    content,
    /^\| <название требования> \| <условие: сбой системы банка> \|/mu,
    'template asks for an external failure row',
  );
  assert.match(
    content,
    /<ожидаемый результат из требования или вопрос владельцу продукта>/u,
    'template keeps failure behavior as a question or requirement result',
  );
  assert.match(
    content,
    /^Одной правкой испортить код: <какое поведение сломано>\. Запустить npm run check: тест падает\. Вернуть правку — тест снова проходит\.$/mu,
    'template describes the sabotage check',
  );
};

const assertSelfCheckEvidence = (guide: GuideShape): void => {
  const step = guide.steps[0]!;
  const example = step.example!.content;
  const template = step.examples![0]!.content;
  const asks = guide.check.join('\n');
  if (/требование, условие, данные, ожидаемый результат, место проверки и итог/u.test(asks))
    for (const content of [example, template]) {
      assert.ok(content.includes(tableHeader), 'six columns are present');
      assert.match(content, /^Ревизия: /mu, 'revision line is present');
      assert.match(content, /^## Проверки$/mu, 'checks section is present');
    }
  if (/Ожидаемый результат взят из принятого требования/u.test(asks))
    for (const content of [example, template]) {
      assert.ok(content.includes(expectedFromRequirement));
      assert.match(content, /автотест/iu);
      assert.match(content, /вручную/u);
    }
  if (/Названы границы 10 000 и 100 000 000/u.test(asks))
    for (const content of [example, template])
      for (const value of ['10 000', '100 000 000', 'неверный ввод', 'сбой системы банка'])
        assert.match(content, new RegExp(value, 'iu'), `self-check evidence: ${value}`);
  if (/Для сбоя внешней системы/u.test(asks))
    for (const content of [example, template])
      assert.match(content, /вопрос владельцу продукта/u, 'failure stays with the product owner');
  if (/проверка теста порчей/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /^## Порча теста$/mu);
      assert.ok(content.includes('Одной правкой'));
      assert.match(content, /падает/u);
      assert.ok(content.includes('Вернуть правку'));
    }
};

export const checkLessonParts = (guide: GuideShape): void => {
  assertLessonFrame(guide, { resultFile: verificationFile, checkItems: 5 });
  const step = guide.steps[0]!;
  const example = step.example!;
  const template = step.examples![0]!;
  assert.match(example.label, /Пример/u);
  assert.match(
    example.content,
    /^# Verification: limit-credit-amount$/mu,
    'verification example title',
  );
  assertExample(example.content);
  assert.match(
    template.content,
    /^# Verification: limit-credit-amount$/mu,
    'verification template title',
  );
  assertTemplate(template.content);
  assertSelfCheckEvidence(guide);
  assert.doesNotMatch(
    template.label,
    /скопируйте/u,
    'the template does not tell the learner to overwrite an existing file',
  );
  assert.match(template.label, /дополните/u, 'the template supplements the learner file');
  const actionText = step.actions.join('\n');
  assert.match(actionText, /Откройте свой/u, 'the learner opens an existing file');
  assert.match(actionText, /уже написанное сохраните/u, 'already written content is kept');
  assert.match(
    actionText,
    /Если файла нет, создайте его из шаблона/u,
    'a missing file is created from the template',
  );
  assert.match(
    actionText,
    /Вопрос задания: что происходит с результатами при ошибке после успеха и после исправления\? Схема и пример разбирают другую часть изменения/u,
    'the task names its own question and keeps the example apart',
  );
  assert.ok(example.content.includes(exampleQuestion));
  assert.ok(template.content.includes(taskQuestion));
  assert.match(
    actionText,
    /ожидаемый результат берите из требования, а не из ответа модели или кода/u,
    'expected result comes from the requirement',
  );
  assert.match(actionText, /Модель \(ИИ\)/u, 'human decision and AI draft are separated');
  assert.match(
    actionText,
    /Сбой внешней системы не выдумывайте/u,
    'failure behavior is not invented',
  );
  assert.match(
    actionText,
    /вопрос владельцу продукта/u,
    'failure question goes to the product owner',
  );
  assert.match(actionText, /git rev-parse HEAD/u, 'the concrete code revision is read');
  assert.match(actionText, /npm run check/u, 'automatic tests from the practicum');
  assert.match(actionText, /npm run dev/u, 'manual browser check from the practicum');
  assert.match(
    actionText,
    /npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta/u,
    'OpenSpec validation accepts the change with the file',
  );
  assert.match(
    actionText,
    /Change &#39;limit-credit-amount&#39; is valid/u,
    'expected validation result',
  );
  assert.match(
    actionText,
    /одной правкой испортите в коде очистку одного результата/iu,
    'test sabotage is performed',
  );
  assert.match(actionText, /верните правку/iu, 'the sabotage edit is reverted');
  assert.match(
    actionText,
    /examples\/credit-calculator-intents\/intent-2-credit-limit\.html/u,
    'the requirement intent page is linked',
  );
  assert.match(
    actionText,
    /examples\/credit-calculator-intents\/intent-2-credit-limit\.md/u,
    'direct markdown',
  );
  assert.doesNotMatch(actionText, /credit-calculator-intents\/README\.(?:html|md)/u);
  assert.match(
    guide.checkAnswer!,
    /В задании проверяют очистку результатов/u,
    'worked answer speaks about the task',
  );
  assert.match(guide.checkAnswer!, /10 001 ₽/u);
  assert.match(guide.checkAnswer!, /9 999 ₽/u);
  assert.match(guide.checkAnswer!, /вопрос\w* владельцу продукта/u);
  assert.match(guide.checkAnswer!, /git rev-parse HEAD/u);
  assert.match(guide.checkAnswer!, /npm run check/u);
};
