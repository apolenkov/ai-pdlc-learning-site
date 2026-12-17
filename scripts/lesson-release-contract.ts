import assert from 'node:assert/strict';

import { assertLessonFrame, type GuideShape } from './lesson-contract-common.ts';

export const releaseFile = 'openspec/changes/limit-credit-amount/release.md';
export const expectedFromRequirement =
  'Основание решения: принятое требование, а не ответ модели или кода.';
export const taskQuestion =
  'Вопрос задания: что делать, если после выпуска на 9 999 ₽ остался прежний платёж вместо ошибки и «—» — продолжать выпуск или вернуться?';
export const exampleQuestion =
  'Вопрос примера: какие поля записи доказывают, что выпуск прошёл, а способ вернуться проверен до выпуска?';
export const learningEnvironment =
  'Учебный пример: события вымышлены. Настоящей среды выпуска у учебного примера нет; учебная среда — ';
const exampleSeparation =
  'Шаблон и задание разбирают другой выпуск — с отклонением после выпуска; в свой файл строки примера не переносите.';
const templateSeparation =
  'Схема и пример разбирают другой выпуск — прошедший без отклонений; в свой файл их строки не переносите.';

const assertReleaseLines = (content: string, template: boolean): void => {
  assert.match(content, /^# Release: limit-credit-amount$/mu, 'release record title');
  assert.ok(content.includes(learningEnvironment), 'learning environment is named explicitly');
  assert.ok(
    content.includes(expectedFromRequirement),
    'decision basis comes from the accepted requirement',
  );
  assert.match(
    content,
    template
      ? /^Версия: <версия по SemVer: MAJOR\.MINOR\.PATCH>\.$/mu
      : /^Версия: 1\.4\.0 по SemVer \(MAJOR\.MINOR\.PATCH\)\.$/mu,
    'version follows SemVer',
  );
  assert.match(
    content,
    template ? /^Коммит: <полный SHA из git rev-parse HEAD>\.$/mu : /^Коммит: [0-9a-f]{40}\.$/mu,
    'full commit SHA is recorded',
  );
  assert.match(
    content,
    template ? /^Среда: <учебная среда словами>\.$/mu : /^Среда: учебная — .+\.$/mu,
    'environment is named in words',
  );
  assert.match(
    content,
    /^До выпуска: \[verification\.md\]\(verification\.md\) — .+\.$/mu,
    'pre-release checks link to verification.md in the same folder',
  );
  assert.match(content, /^После выпуска: .+\.$/mu, 'post-release check is recorded');
  assert.match(
    content,
    /^Черновик записи: ИИ по вашим фактам и шаблону\.$/mu,
    'AI draft is named separately',
  );
  assert.match(content, /^Решение принял: .+\.$/mu, 'human decision owner is named');
  assert.match(
    content,
    template
      ? /^Условие возврата: <наблюдаемое отклонение, при котором возвращаемся>\.$/mu
      : /^Условие возврата: если после выпуска .+\.$/mu,
    'return condition is observable',
  );
  assert.match(
    content,
    template
      ? /^Способ вернуться проверен до выпуска: git tag -a v<версия> -m "limit-credit-amount <версия>"; во временной копии git revert --no-edit <полный SHA>; npm run check и npm run dev — <что увидели>\.$/mu
      : /^Способ вернуться проверен до выпуска: git tag -a v1\.4\.0 -m "limit-credit-amount 1\.4\.0"; во временной копии git revert --no-edit [0-9a-f]{40}; npm run check и npm run dev .+\.$/mu,
    'return method is tested before release with tag, revert, build and run',
  );
  assert.match(
    content,
    template
      ? /^Решение: <выпустить \| ограничить \| остановить>\.$/mu
      : /^Решение: выпустить\.$/mu,
    'decision is one of release, limit or stop',
  );
};

const assertExample = (content: string): void => {
  assertReleaseLines(content, false);
  assert.ok(content.includes(exampleQuestion), 'example names its own question');
  assert.ok(content.includes(exampleSeparation), 'example keeps the task apart');
  assert.match(
    content,
    /^Предмет примера: выпуск limit-credit-amount, проверка после выпуска прошла без отклонений\.$/mu,
    'example covers a release without deviations',
  );
  assert.match(
    content,
    /^Решение принял: владелец продукта «Кредитный калькулятор»\.$/mu,
    'a person owns the release decision',
  );
  assert.match(
    content,
    /^После выпуска: в учебной среде 10 000 и 100 000 000 ₽ считаются, 9 999 и 100 000 001 ₽ дают ошибку и «—», очистка результатов работает; отклонений нет\.$/mu,
    'post-release check passed in the learning environment',
  );
};

const assertTemplate = (content: string): void => {
  assertReleaseLines(content, true);
  assert.ok(content.includes(taskQuestion), 'template names the task question');
  assert.ok(content.includes(templateSeparation), 'template keeps the example apart');
  assert.match(
    content,
    /^Предмет задания: выпуск limit-credit-amount, проверка после выпуска нашла отклонение\.$/mu,
    'template names the deviation release',
  );
  assert.match(
    content,
    /^Решение принял: <человек: роль и имя>\.$/mu,
    'template leaves the human decision owner as a placeholder',
  );
  assert.doesNotMatch(
    content,
    /^Решение: (?:выпустить|ограничить|остановить)\.$/mu,
    'the template does not contain a ready task decision',
  );
};

const assertSelfCheckEvidence = (guide: GuideShape): void => {
  const step = guide.steps[0]!;
  const example = step.example!.content;
  const template = step.examples![0]!.content;
  const asks = guide.check.join('\n');
  if (/В release\.md указаны версия/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /^Версия: /mu);
      assert.match(content, /SemVer/u);
      assert.match(content, /^Коммит: /mu);
      assert.match(content, /^Среда: /mu);
      assert.match(content, /^До выпуска: \[verification\.md\]\(verification\.md\) — /mu);
    }
  if (/Записано, что проверено после выпуска/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /^После выпуска: /mu);
      assert.match(content, /^Решение принял: /mu);
      assert.ok(content.includes(expectedFromRequirement));
    }
  if (/Названы условие возврата/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /^Условие возврата: /mu);
      assert.match(content, /^Способ вернуться проверен до выпуска: /mu);
      assert.match(content, /git tag -a v/u);
      assert.match(content, /git revert --no-edit /u);
      assert.match(content, /npm run check/u);
      assert.match(content, /npm run dev/u);
    }
  if (/Решение записано одним из слов/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /^Черновик записи: ИИ по вашим фактам и шаблону\.$/mu);
      assert.match(content, /^Решение принял: /mu);
      assert.match(content, /^Решение: /mu);
    }
  if (/Решение записано одним из слов/u.test(asks)) {
    assert.match(template, /^Решение: <выпустить \| ограничить \| остановить>\.$/mu);
    assert.match(example, /^Решение: (?:выпустить|ограничить|остановить)\.$/mu);
  }
  if (/Сказано, что настоящей среды выпуска/u.test(asks))
    for (const content of [example, template]) {
      assert.ok(content.includes(learningEnvironment));
      assert.match(content, /Учебный пример: события вымышлены/u);
    }
};

const assertRolesAndAnswer = (guide: GuideShape): void => {
  assert.match(
    guide.roles?.[0] ?? '',
    /Владелец продукта принимает решение о выпуске и возврате/u,
    'roles name the human release owner',
  );
  assert.match(
    guide.roles?.[1] ?? '',
    /Модель \(ИИ\) готовит черновик/u,
    'roles limit the model to a draft',
  );
  assert.match(
    guide.checkAnswer!,
    /В задании после выпуска на 9 999 ₽/u,
    'worked answer speaks about the task',
  );
  assert.match(guide.checkAnswer!, /остановить/u);
  assert.match(guide.checkAnswer!, /git revert --no-edit/u);
  assert.match(guide.checkAnswer!, /npm run check/u);
  assert.match(guide.checkAnswer!, /npm run dev/u);
  assert.match(guide.checkAnswer!, /принимает человек/u);
  assert.match(guide.checkAnswer!, /SemVer/u);
  assert.doesNotMatch(guide.checkAnswer!, /В примере/u);
};

export const checkLessonParts = (guide: GuideShape): void => {
  assertLessonFrame(guide, { resultFile: releaseFile, checkItems: 5 });
  const step = guide.steps[0]!;
  const example = step.example!;
  const template = step.examples![0]!;
  assert.match(example.label, /Пример/u);
  assert.match(example.label, /учебный/u);
  assert.match(example.content, /^# Release: limit-credit-amount$/mu, 'release example title');
  assertExample(example.content);
  assert.match(template.content, /^# Release: limit-credit-amount$/mu, 'release template title');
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
  assert.ok(example.content.includes(exampleQuestion));
  assert.ok(template.content.includes(taskQuestion));
  assert.ok(
    actionText.includes(
      `${taskQuestion} Схема и пример разбирают другой выпуск — прошедший проверку без отклонений; в свой файл их строки не переносите.`,
    ),
    'the task names its own question and keeps the example apart',
  );
  assert.match(
    actionText,
    /Сверяйтесь с принятым требованием, а не с ответом модели или кода/u,
    'decision basis comes from the accepted requirement',
  );
  assert.match(actionText, /Модель \(ИИ\)/u, 'human decision and AI draft are separated');
  assert.match(
    actionText,
    /решение о выпуске и возврате принимает человек/u,
    'a person decides release and rollback',
  );
  assertRolesAndAnswer(guide);
  assert.match(actionText, /SemVer \(MAJOR\.MINOR\.PATCH\)/u, 'SemVer is named in the task');
  assert.match(actionText, /git rev-parse HEAD/u, 'the concrete code revision is read');
  assert.match(
    actionText,
    /git tag -a v1\.4\.0 -m "limit-credit-amount 1\.4\.0"/u,
    'rollback is prepared with an annotated release tag',
  );
  assert.match(
    actionText,
    /git revert --no-edit &lt;FULL_SHA&gt;/u,
    'rollback cancels the faulty change with a new revert commit',
  );
  assert.match(actionText, /npm run check/u, 'practicum build check is named');
  assert.match(actionText, /npm run dev/u, 'practicum run command is named');
  assert.match(
    actionText,
    /npm exec openspec -- validate limit-credit-amount --strict --store sdd-credit-calculator-product-meta/u,
    'OpenSpec validation accepts the change with release.md',
  );
  assert.match(
    actionText,
    /Change &#39;limit-credit-amount&#39; is valid/u,
    'expected validation result',
  );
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
  assert.doesNotMatch(
    actionText,
    /вернуть правку/iu,
    'the wording names cancelling the faulty change instead of an ambiguous revert',
  );
};
