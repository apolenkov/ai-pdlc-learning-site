import assert from 'node:assert/strict';

import { assertLessonFrame, section, type GuideShape } from './lesson-contract-common.ts';

export const verificationFile = 'openspec/changes/limit-credit-amount/verification.md';
export const fullRevision = '4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a';
export const taskQuestion =
  'Вопрос задания: что происходит с результатами при ошибке после успеха и после исправления?';
export const exampleQuestion =
  'Вопрос примера: какие проверки доказывают границы суммы 10 000 и 100 000 000 ₽ включительно?';
export const revisitCondition =
  'Пересмотреть, если: изменится ревизия кода или принятое требование, а также когда владелец продукта ответит про сбой системы банка.';
const requirementLine =
  'Требование: openspec/changes/limit-credit-amount/specs/credit-calculator/spec.md.';
const tableHeader =
  '| Требование | Условие | Данные | Ожидаемый результат | Где проверяется | Итог на ревизии |';
const selfCheckPatterns = [
  /В verification\.md у каждой проверки есть требование, условие, данные, ожидаемый результат, место проверки и итог на ревизии\?/u,
  /Ожидаемый результат взят из требования, а не из ответа модели или кода, и для выполняемых проверок указано, где проверяется — автотест или вручную\?/u,
  /Проверены ли успешный расчёт, очистка всех результатов при неверном вводе после успеха, восстановление после исправления, а сбой системы банка записан отдельно\?/u,
  /Для сбоя внешней системы поведение не выдумано, а записано как вопрос владельцу продукта\?/u,
  /Описана ли намеренная ошибка в коде: одной правкой сломать код, увидеть падение теста и отменить ошибочную правку, а если тест не упал — записать, что автотеста нет, и проверить вручную\?/u,
] as const;

const assertPlanLines = (content: string, template: boolean): void => {
  assert.match(content, /^# Verification: limit-credit-amount$/mu, 'plan title');
  assert.ok(content.includes(requirementLine), 'requirement path is named');
  assert.match(
    content,
    template
      ? /^Ревизия: <полный SHA из git rev-parse HEAD>\.$/mu
      : new RegExp(`^Ревизия: ${fullRevision}\\.$`, 'mu'),
    'revision is named',
  );
  assert.match(content, /^## Проверки$/mu, 'checks section');
  assert.ok(
    content.includes(tableHeader),
    'table columns requirement, condition, data, result, place, outcome',
  );
  assert.match(content, /^## Намеренная ошибка в коде$/mu, 'intentional code error section');
  assert.match(content, /Одной (?:временной )?правкой/u, 'one-edit intentional error');
  assert.match(content, /падает/u, 'the test fails');
  assert.match(content, /Отменить ошибочную правку/u, 'the erroneous edit is reverted');
  assert.match(content, /^Пересмотреть, если: .+$/mu, 'real reconsideration condition');
  assert.ok(
    content.includes(revisitCondition),
    'revisit condition names revision, requirement and owner answer',
  );
  for (const value of ['неверный ввод', 'сбой системы банка', 'вопрос владельцу продукта']) {
    assert.match(content, new RegExp(value, 'iu'), `required content: ${value}`);
  }
  if (!template) {
    for (const value of ['10 000', '100 000 000'])
      assert.match(content, new RegExp(value, 'iu'), `example content: ${value}`);
  }
  assert.match(content, /автотест/iu, 'automatic test named');
  assert.match(content, /вручную/u, 'manual check named');
  assert.doesNotMatch(content, /Порча теста|порч[аи]|Вернуть правку/iu, 'old wording is gone');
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
    /^Ревизия и прогон учебные, вымышлены; SHA полный, 40 знаков\.$/mu,
    'example marks the revision and the run as invented and the SHA as full',
  );
  assert.equal(fullRevision.length, 40, 'the example revision is a full 40-character SHA');
  assert.doesNotMatch(content, /4f2c9a1\./u, 'the example does not use a short hash');
  const checks = section(content, 'Проверки');
  for (const expected of [
    `| Диапазон суммы | Нижняя граница включена | 10 000 ₽; 0%; 1 месяц | Платёж 10 000 ₽, ошибки нет | автотест | проходит, ${fullRevision} |`,
    `| Диапазон суммы | Верхняя граница включена | 100 000 000 ₽; 0%; 1 месяц | Платёж 100 000 000 ₽, ошибки нет | автотест | проходит, ${fullRevision} |`,
    `| Диапазон суммы | Неверный ввод: ниже минимума | 9 999 ₽; 0%; 12 месяцев | Ошибка и «—» вместо каждого результата | автотест | проходит, ${fullRevision} |`,
    `| Диапазон суммы | Неверный ввод: выше максимума | 100 000 001 ₽; 0%; 12 месяцев | Ошибка и «—» вместо каждого результата | вручную, npm run dev | проходит, ${fullRevision} |`,
    '| Диапазон суммы | Сбой системы банка | система банка недоступна | Требованиями не задано: вопрос владельцу продукта; проверку не выполняем | — (после ответа владельца продукта) | открытый вопрос |',
  ])
    assert.ok(checks.includes(expected), `example row: ${expected}`);
  assert.match(
    content,
    /^Одной правкой внести намеренную ошибку в код: ослабить нижнюю границу, и 10 000 ₽ начинает отклоняться\. Автотест на 10 000 ₽ падает\. Отменить ошибочную правку — тест снова проходит\.$/mu,
    'example intentional error is concrete',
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
  assert.doesNotMatch(
    content,
    /границы суммы|10 000 и 100 000 000|Схема и пример разбирают/iu,
    'template does not repeat the example boundaries or the transfer warning',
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
    /^Одной временной правкой внести намеренную ошибку в код: <какое поведение сломано>\. Запустить npm run check: тест падает\. Отменить ошибочную правку — тест снова проходит\. Если тест не упал, автотеста на это поведение нет: записать это и проверить вручную\.$/mu,
    'template describes the intentional code error and the missing automated test',
  );
};

const assertSelfCheckEvidence = (guide: GuideShape): void => {
  const step = guide.steps[0]!;
  const example = step.example!.content;
  const template = step.examples![0]!.content;
  assert.equal(guide.check.length, selfCheckPatterns.length, 'self-check has five items');
  selfCheckPatterns.forEach((pattern, index) =>
    assert.match(guide.check[index]!, pattern, `self-check item ${index + 1}`),
  );
  for (const content of [example, template]) {
    assert.ok(content.includes(tableHeader), 'six columns are present');
    assert.match(content, /^Ревизия: /mu, 'revision line is present');
    assert.match(content, /^## Проверки$/mu, 'checks section is present');
  }
  for (const content of [example, template]) {
    assert.ok(content.includes(requirementLine), 'expected result comes from the requirement');
    assert.match(content, /Ожидаемый результат/u, 'expected result column is present');
    assert.match(content, /автотест/iu, 'automatic test is named');
    assert.match(content, /вручную/u, 'manual check is named');
  }
  assert.match(
    template,
    /<ожидаемый результат из требования>/u,
    'template takes the expected result from the requirement',
  );
  for (const content of [example, template]) {
    assert.match(content, /неверный ввод/iu, 'invalid input is named');
    assert.match(content, /сбой системы банка/iu, 'bank system failure is named');
    assert.match(content, /вопрос владельцу продукта/iu, 'failure question is named');
  }
  assert.match(example, /ошибки нет/u, 'example shows a successful calculation');
  assert.match(
    example,
    /Ошибка и «—» вместо каждого результата/u,
    'example clears every result on an invalid input',
  );
  assert.match(
    example,
    /— \(после ответа владельца продукта\)/u,
    'example marks the external failure place after the product owner answer',
  );
  assert.match(
    template,
    /очистка результатов при ошибке после успеха и восстановление после исправления/u,
    'template names clearing all results and restoration',
  );
  for (const content of [example, template])
    assert.match(content, /вопрос владельцу продукта/u, 'failure stays with the product owner');
  for (const content of [example, template]) {
    assert.match(content, /^## Намеренная ошибка в коде$/mu, 'intentional code error section');
    assert.match(content, /Одной (?:временной )?правкой/u, 'one-edit intentional error');
    assert.match(content, /падает/u, 'the test fails');
    assert.match(content, /Отменить ошибочную правку/u, 'the erroneous edit is reverted');
  }
  assert.match(
    template,
    /Если тест не упал, автотеста на это поведение нет: записать это и проверить вручную/u,
    'template covers a missing automated test',
  );
};

const assertTaskActions = (actionText: string): void => {
  assert.match(actionText, /Откройте свой/u, 'the learner opens an existing file');
  assert.match(actionText, /уже написанное сохраните/u, 'already written content is kept');
  assert.match(
    actionText,
    /Если файла нет, создайте его из шаблона/u,
    'a missing file is created from the template',
  );
  assert.match(
    actionText,
    /Остальные файлы и код пока не меняйте/u,
    'the code is left untouched until the intentional error step',
  );
  assert.match(
    actionText,
    /Вопрос задания: что происходит с результатами при ошибке после успеха и после исправления\? Схема и пример — о другой части изменения/u,
    'the task names its own question and keeps the example apart',
  );
  assert.match(
    actionText,
    /ожидаемый результат берите из требования, а не из ответа модели или кода/u,
    'expected result comes from the requirement',
  );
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
    /В столбец итога в <code>verification\.md<\/code> запишите итоговую строку прогона, а не весь вывод/u,
    'the summary line of the test run goes to the outcome column',
  );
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
    /Проверьте намеренную ошибку в коде: одной временной правкой сломайте в коде очистку одного результата/iu,
    'intentional code error is performed',
  );
  assert.match(actionText, /отмените ошибочную правку/iu, 'the erroneous edit is reverted');
  assert.match(
    actionText,
    /Если тест не упал, автотеста на это поведение нет/u,
    'a missing automated test is recorded and checked manually',
  );
  assert.match(actionText, /Намеренная ошибка в коде/u, 'the section is named in the task');
  assert.doesNotMatch(actionText, /Порча теста|порч[аи]|верните правку/iu, 'old wording is gone');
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
};

const assertWorkedAnswer = (guide: GuideShape): void => {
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
  assert.match(
    guide.checkAnswer!,
    /Для намеренной ошибки в коде ослабьте очистку одного результата одной правкой, увидьте падение/u,
    'worked answer describes the intentional code error',
  );
  assert.match(guide.checkAnswer!, /отмените ошибочную правку/u);
  assert.match(guide.checkAnswer!, /Если тест не упал|если тест не упал/u);
  assert.doesNotMatch(guide.checkAnswer!, /порч[аи]/iu, 'worked answer drops the old wording');
  assert.match(
    guide.output,
    /намеренная ошибка в коде описана/u,
    'result names the intentional error',
  );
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
  assert.ok(example.content.includes(exampleQuestion));
  assert.ok(template.content.includes(taskQuestion));
  const roles = (guide as GuideShape & { roles?: readonly string[] }).roles ?? [];
  assert.ok(
    roles.some((role) => /Модель \(ИИ\)/u.test(role) && /черновик/u.test(role)),
    'human decision and AI draft are separated',
  );
  assertTaskActions(step.actions.join('\n'));
  assertWorkedAnswer(guide);
};
