import assert from 'node:assert/strict';

import { assertLessonFrame, type GuideShape } from './lesson-contract-common.ts';

export const observationFile = 'openspec/changes/limit-credit-amount/observation.md';
export const taskQuestion =
  'Вопрос задания: что означают ошибки на 10 000 ₽ в расчётах с суммой внутри границ и какое решение принять: оставить, доработать или вернуть?';
export const exampleQuestion =
  'Вопрос примера: что показала первая проверка после выпуска и какое решение из неё следует?';
export const exampleSeparation =
  'Шаблон и задание разбирают другую меру того же замысла; в свой файл строки примера не переносите.';
export const templateSeparation =
  'Схема и пример разбирают другую меру того же замысла — сколько расчётов для сумм вне границ показывают платёж; в свой файл их строки не переносите.';
export const taskData =
  'Данные задания (учебные, вымышлены): за 14 дней после выпуска 5 из 240 расчётов с суммой внутри границ показали ошибку, все 5 — для суммы 10 000 ₽.';
export const sourceIntent = 'замысла этапа 01';
export const personalData =
  'Персональные данные клиентов в наблюдение не собирают: берите только обезличенные числа.';

const commonFields = [
  'Результат из замысла:',
  'Мера:',
  'Откуда число:',
  'Значение до:',
  'Цель:',
  'Когда смотрим:',
  'Кто смотрит:',
  'Что увидели:',
  'Другое объяснение:',
  'Черновик записи:',
  'Решение принял:',
  'Решение:',
  'Новый замысел:',
];

const assertFields = (content: string, template: boolean): void => {
  assert.match(content, /^# Observation: limit-credit-amount$/mu, 'observation title');
  for (const field of commonFields) {
    assert.match(content, new RegExp(`^${field} \\S`, 'mu'), `field ${field} is present`);
  }
  assert.match(
    content,
    /^Другое объяснение: .+; проверить: .+$/mu,
    'alternative explanation names how to check it',
  );
  assert.match(
    content,
    template
      ? /^Черновик записи: <кто подготовил черновик: человек или ИИ по вашим фактам и шаблону>\.$/mu
      : /^Черновик записи: ИИ по вашим фактам и шаблону\.$/mu,
    'draft author is named without forcing AI',
  );
  assert.match(
    content,
    template
      ? /^Решение принял: <человек: роль и имя>\.$/mu
      : /^Решение принял: владелец продукта «Кредитный калькулятор»\.$/mu,
    'a person owns the decision',
  );
  assert.match(
    content,
    template ? /^Решение: <оставить \| доработать \| вернуть>\.$/mu : /^Решение: доработать\.$/mu,
    'decision is one of keep, improve, return',
  );
  assert.match(
    content,
    /^Основание записи: /mu,
    'the record states where the outcome and measure come from',
  );
  assert.match(
    content,
    /замысел этапа 01|замысла этапа 01/u,
    'the outcome and measure come from the stage 01 intent',
  );
  assert.match(content, /^Мера: /mu, 'measure is named');
};

const assertExample = (content: string): void => {
  assertFields(content, false);
  assert.ok(
    content.includes('Учебный пример: события и числа вымышлены.'),
    'fictional example is marked in the file',
  );
  assert.ok(
    content.includes(
      'Настоящей среды выпуска у учебного примера нет; учебная среда — локальный запуск сервиса после npm run dev.',
    ),
    'the learning environment is named in words',
  );
  assert.match(
    content,
    /^Предмет примера: мера «сколько расчётов для сумм вне границ показывают платёж»\.$/mu,
    'example measure is the out-of-bound payment count',
  );
  assert.ok(content.includes(exampleQuestion), 'example names its own question');
  assert.ok(content.includes(exampleSeparation), 'example keeps the task apart');
  assert.ok(
    content.includes(
      'Основание записи: результат и мера взяты из замысла этапа 01, а не из ответа модели или кода.',
    ),
    'example takes the outcome and measure from the intent, not from code or a model',
  );
  assert.match(
    content,
    /^Результат из замысла: сумма вне границ 10 000–100 000 000 ₽ — ошибка и «—» вместо каждого результата\.$/mu,
  );
  assert.match(content, /^Мера: сколько расчётов для сумм вне границ показывают платёж\.$/mu);
  assert.match(
    content,
    /^Откуда число: обезличенный журнал событий учебного сервиса, событие «расчёт»\.$/mu,
  );
  assert.match(
    content,
    /^Значение до: в замысле нет — пробел; получить: снять тот же показатель за 14 дней до выпуска по журналу \(учебное правило\)\.$/mu,
    'missing baseline is recorded as a gap and its measurement method is named',
  );
  assert.match(content, /^Цель: 0 расчётов с платежом для сумм вне границ\.$/mu);
  assert.match(
    content,
    /^Когда смотрим: через 14 дней после выпуска, 01\.07\.2027 \(учебная дата, вымышлена\)\.$/mu,
  );
  assert.match(content, /^Кто смотрит: владелец продукта «Кредитный калькулятор»\.$/mu);
  assert.match(
    content,
    /^Что увидели: 3 из 40 расчётов с суммой вне границ показали платёж \(учебные числа, вымышлены\), все три — в первый час после выпуска\.$/mu,
    'observed fiction is marked as learning numbers',
  );
  assert.match(
    content,
    /^Другое объяснение: у части клиентов осталась старая страница в кэше; проверить: сверить версию сборки в событии журнала и открыть страницу с очищенным кэшем\.$/mu,
  );
  assert.match(content, /^Решение: доработать\.$/mu);
  assert.match(
    content,
    /^Новый замысел: обновлять старую страницу у клиентов, чтобы новый расчёт открывался без ручного сброса кэша; ссылка на observation\.md\.$/mu,
    'the decision leads to a new intent that refers to observation.md',
  );
};

const assertTemplate = (content: string): void => {
  assertFields(content, true);
  assert.ok(
    content.includes(
      'Учебный пример: события вымышлены. Настоящей среды выпуска у учебного примера нет; учебная среда — <название учебной среды словами>.',
    ),
    'template keeps the learning environment as a placeholder',
  );
  assert.match(
    content,
    /^Предмет задания: мера «сколько расчётов с суммой внутри границ показывают ошибку»\.$/mu,
    'template names the task measure',
  );
  assert.ok(content.includes(taskQuestion), 'template names the task question');
  assert.ok(content.includes(taskData), 'template gives the learning task data');
  assert.ok(content.includes(templateSeparation), 'template keeps the example apart');
  assert.match(
    content,
    /^Основание записи: <откуда взяты результат и мера: из замысла этапа 01, ответа модели или кода>\.$/mu,
    'template leaves the basis as a field, not a ready answer',
  );
  assert.match(content, /^Результат из замысла: <какой результат обещал замысел>\.$/mu);
  assert.match(content, /^Мера: <что измеряем>\.$/mu);
  assert.match(
    content,
    /^Откуда число: <обезличенный источник данных и как из него получается число>\.$/mu,
  );
  assert.match(
    content,
    /^Значение до: <число из замысла; если числа нет — что записать и как получить>\.$/mu,
    'template asks how to record a missing baseline without giving the answer',
  );
  assert.match(content, /^Цель: <значение, к которому идём>\.$/mu);
  assert.match(content, /^Когда смотрим: <дата или срок проверки>\.$/mu);
  assert.match(content, /^Кто смотрит: <человек: роль и имя>\.$/mu);
  assert.match(
    content,
    /^Что увидели: <число за период и что оно значит по сравнению с целью>\.$/mu,
  );
  assert.match(
    content,
    /^Другое объяснение: <какая ещё причина могла изменить число>; проверить: <чем проверить>\.$/mu,
  );
  assert.match(content, /^Новый замысел: <.+observation\.md>\.$/mu);
  assert.doesNotMatch(
    content,
    /^Решение: (?:оставить|доработать|вернуть)\.$/mu,
    'the template does not contain a ready task decision',
  );
  assert.doesNotMatch(
    content,
    /в замысле нет — пробел|сломана включённая граница|система банка могла поднять|вернуть изменение/u,
    'the template does not give away the worked answer',
  );
  assert.doesNotMatch(
    content,
    /^Значение до: \d/mu,
    'the template does not invent a baseline number',
  );
};

const assertSelfCheckEvidence = (guide: GuideShape): void => {
  const step = guide.steps[0]!;
  const example = step.example!.content;
  const template = step.examples![0]!.content;
  const asks = guide.check.join('\n');
  assert.match(asks, /заполнителей/u, 'self-check asks for filled facts, not empty placeholders');
  assert.match(
    asks,
    /результат из замысла, мера, откуда число, значение до, цель, когда и кто смотрит/u,
  );
  assert.match(asks, /Значение до не выдумано/u);
  assert.match(asks, /другое объяснение/u);
  assert.match(asks, /оставить, доработать или вернуть/u);
  assert.match(asks, /новый замысел/u);
  for (const content of [example, template]) {
    assert.match(content, /^Результат из замысла: /mu);
    assert.match(content, /^Мера: /mu);
    assert.match(content, /^Откуда число: /mu);
    assert.match(content, /^Значение до: /mu);
    assert.match(content, /^Цель: /mu);
    assert.match(content, /^Когда смотрим: /mu);
    assert.match(content, /^Кто смотрит: /mu);
    assert.match(content, /^Что увидели: /mu);
    assert.match(content, /^Другое объяснение: .+; проверить: /mu);
    assert.match(content, /^Решение принял: /mu);
    assert.match(content, /^Решение: /mu);
    assert.match(content, /^Новый замысел: /mu);
  }
  assert.match(example, /^Значение до: в замысле нет — пробел; получить: /mu);
  assert.match(
    template,
    /^Значение до: <число из замысла; если числа нет — что записать и как получить>\.$/mu,
  );
  assert.match(example, /^Что увидели: \d/mu);
  assert.match(template, /^Что увидели: <число за период/mu);
  assert.match(example, /^Другое объяснение: .+; проверить: .+$/mu);
  assert.match(template, /^Другое объяснение: <.+>; проверить: <.+>\.$/mu);
  assert.match(example, /^Решение: (?:оставить|доработать|вернуть)\.$/mu);
  assert.match(template, /^Решение: <оставить \| доработать \| вернуть>\.$/mu);
  assert.match(example, /^Новый замысел: .+observation\.md\.$/mu);
  assert.match(template, /^Новый замысел: <.+>\.$/mu);
};

const assertRolesAndAnswer = (guide: GuideShape): void => {
  assert.match(
    guide.roles?.[0] ?? '',
    /Владелец продукта решает, оставить изменение, доработать или вернуть/u,
    'roles name the human decision owner',
  );
  assert.match(guide.roles?.[0] ?? '', /обезличенные данные/u, 'facts come from anonymized data');
  assert.match(
    guide.roles?.[1] ?? '',
    /Модель \(ИИ\) по вашему запросу готовит только черновик/u,
    'roles limit the model to a draft',
  );
  assert.match(
    guide.roles?.[1] ?? '',
    /не меняет файлы без вашей команды/u,
    'the model does not change files on its own',
  );
  assert.match(guide.checkAnswer!, /В задании мера/u, 'worked answer speaks about the task');
  assert.match(guide.checkAnswer!, /5 из 240/u, 'worked answer uses the task data');
  assert.match(guide.checkAnswer!, /10 000 ₽/u);
  assert.match(guide.checkAnswer!, /Другое объяснение/u);
  assert.match(guide.checkAnswer!, /проверить/u);
  assert.match(guide.checkAnswer!, /вернуть изменение/u);
  assert.match(guide.checkAnswer!, /новый замысел/u);
  assert.match(guide.checkAnswer!, /пробел/u);
  assert.match(guide.checkAnswer!, /принял человек/u);
  assert.doesNotMatch(guide.checkAnswer!, /В примере/u);
};

export const checkLessonParts = (guide: GuideShape): void => {
  assertLessonFrame(guide, { resultFile: observationFile, checkItems: 5 });
  const step = guide.steps[0]!;
  const example = step.example!;
  const template = step.examples![0]!;
  assert.match(example.label, /Пример/u);
  assert.match(example.label, /учебный/u);
  assert.match(template.label, /Шаблон/u);
  assert.doesNotMatch(
    template.label,
    /скопируйте/u,
    'the template does not tell the learner to overwrite an existing file',
  );
  assert.match(template.label, /дополните/u, 'the template supplements the learner file');
  assertExample(example.content);
  assertTemplate(template.content);
  assertSelfCheckEvidence(guide);
  assertRolesAndAnswer(guide);
  const actions = step.actions;
  const actionText = actions.join('\n');
  assert.match(
    actions[0] ?? '',
    /Откройте принятое изменение/u,
    'the learner opens the accepted change first',
  );
  assert.match(actions[0] ?? '', /release\.md/u);
  assert.match(actions[0] ?? '', /observation\.md/u);
  assert.match(actions[0] ?? '', /уже написанное сохраните/u, 'already written content is kept');
  assert.match(actions[0] ?? '', /Если файла нет, создайте его из шаблона/u);
  assert.match(actions[1] ?? '', /Заполните в <code>observation\.md<\/code> поля до решения/u);
  assert.ok(actionText.includes(taskQuestion), 'the task names its own question');
  assert.ok(
    template.content.includes(taskData),
    'the template gives the learning data to the learner',
  );
  assert.ok(actionText.includes('Данные задания — в шаблоне.'));
  assert.ok(
    actionText.includes(
      'Схема и пример разбирают другую меру того же замысла; в свой файл их строки не переносите.',
    ),
    'the task keeps the example apart',
  );
  assert.ok(
    actions[1]?.includes('Число не придумывайте') || actionText.includes('число не придумывайте'),
  );
  assert.match(actionText, /Значение «до» возьмите из замысла/u);
  assert.match(actionText, /запишите пробел и назовите, как его получить/u);
  assert.ok(actionText.includes(personalData), 'personal data are not collected, one clear phrase');
  assert.match(actionText, /хотя бы одно другое объяснение отклонения и чем его проверить/u);
  assert.match(actionText, /Вывод не подсказан/u, 'the task does not hint the conclusion');
  assert.match(actionText, /решение принимает человек/u, 'a person decides');
  assert.match(
    actionText,
    /замысла этапа 01/u,
    'result and measure come from the intent of stage 01',
  );
  assert.match(actionText, /замыслу/u);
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
    actionText,
    /examples\/intent-plan\/intent-template\.html/u,
    'the stage 01 intent template is linked',
  );
  assert.match(
    actionText,
    /npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta/u,
    'OpenSpec validation accepts the change with observation.md',
  );
  assert.match(actionText, /Change &#39;limit-credit-amount&#39; is valid/u);
  const openAt = actionText.indexOf('Откройте принятое изменение');
  const fillAt = actionText.indexOf('Заполните в <code>observation.md</code> поля до решения');
  const dataAt = actionText.indexOf(taskQuestion);
  const decideAt = actionText.indexOf('Решите сами по данным и замыслу');
  const validateAt = actionText.indexOf('Проверьте форму записи в OpenSpec');
  assert.ok(
    openAt >= 0 && openAt < fillAt && fillAt < dataAt && dataAt < decideAt && decideAt < validateAt,
    'steps follow the real order: open sources, fill pre-decision fields, read observed data, decide, validate',
  );
  const links = (step.links ?? []).map(([label, href]) => `${label} ${href}`).join('\n');
  assert.match(links, /sre\.google\/sre-book\/monitoring-distributed-systems\//u);
  assert.match(links, /sre\.google\/sre-book\/service-level-objectives\//u);
  assert.match(links, /opentelemetry\.io\/docs\/concepts\/signals\/metrics\//u);
  assert.equal(
    JSON.stringify(guide).split('Персональные данные клиентов в наблюдение не собирают').length - 1,
    1,
    'the personal-data phrase is said once',
  );
};
