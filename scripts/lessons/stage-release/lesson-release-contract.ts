import assert from 'node:assert/strict';

import { checkTexts } from '../../guides/check-texts.ts';
import { assertLessonFrame, type GuideShape, lessonParts } from '../lesson-contract-common.ts';
import { fullRevision } from '../stage-testing/lesson-testing-contract.ts';
import {
  assertActions,
  assertNoLimitedDecision,
  assertRolesAndAnswer,
} from './lesson-release-guide-checks.ts';

export const releaseFile = 'openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/release.md';
export const expectedFromRequirement =
  'Основание решения: принятое требование, а не ответ модели или кода.';
export const taskQuestion =
  'Вопрос задания: что делать, если после выпуска на 9 999 ₽ остался прежний платёж вместо ошибки и «—» — продолжать выпуск или вернуться?';
export const exampleQuestion =
  'Вопрос примера: какие поля записи доказывают, что выпуск прошёл, а способ вернуться проверен до выпуска?';
export const learningEnvironment =
  'Учебный пример: события вымышлены. Настоящей среды выпуска у учебного примера нет; учебная среда — ';
/** The released commit is the revision the testing lesson has checked. */
export const exampleCommit = fullRevision;

// The ready template invites the learner to fill in fields; a sabotaged one never drops below this count.
const MIN_TEMPLATE_PLACEHOLDERS = 10;

const selfCheckPatterns = [
  /^В release\.md записаны версия по SemVer, полный SHA этого выпуска и среда словами\?$/u,
  /^Ссылка на свой verification\.md из урока «Тестирование и доказательства» ведёт в той же папке, а проверки до выпуска привязаны к коммиту\?$/u,
  /^Условие возврата — наблюдаемое отклонение, а способ вернуться \(git tag, git revert, npm ci, npm run check, npm run dev\) проверен до выпуска и записан\?$/u,
  /^Записаны проверка после выпуска, основание из принятого требования и решение продолжить выпуск или остановить и вернуться; его принял человек\?$/u,
  /^Учебная среда названа словами, а настоящая среда выпуска и вымышленные события — как учебные\?$/u,
] as const;

const templatePlaceholders = [
  /^Учебный пример: события вымышлены\. Настоящей среды выпуска у учебного примера нет; учебная среда — <название учебной среды словами>\.$/mu,
  /^Основание решения: <какое принятое требование обосновывает решение>\.$/mu,
  /^Версия: <версия по SemVer: MAJOR\.MINOR\.PATCH>\.$/mu,
  /^Коммит: <полный SHA из git rev-parse HEAD>\.$/mu,
  /^Среда: <учебная среда словами>\.$/mu,
  /^До выпуска: \[verification\.md\]\(verification\.md\) — <какие проверки пройдены на этом коммите>\.$/mu,
  /^После выпуска: <что проверено в учебной среде после выпуска и какой результат>\.$/mu,
  /^Черновик записи: <кто готовил черновик и по каким фактам; или «без черновика»>\.$/mu,
  /^Решение принял: <человек: роль и имя>\.$/mu,
  /^Условие возврата: <наблюдаемое отклонение, при котором возвращаемся>\.$/mu,
  /^Способ вернуться проверен до выпуска: <команды и что они показали>\.$/mu,
  /^Решение: <продолжить выпуск \| остановить и вернуться>\.$/mu,
] as const;

const assertExampleHeader = (content: string): void => {
  assert.match(content, /^# Release: limit-credit-amount$/mu, 'release example title');
  assert.ok(
    content.includes(learningEnvironment),
    'example names the learning environment explicitly',
  );
  assert.ok(
    content.includes(expectedFromRequirement),
    'example basis comes from the accepted requirement',
  );
  assert.ok(content.includes(exampleQuestion), 'example names its own question');
  assert.match(
    content,
    /^Предмет примера: выпуск limit-credit-amount, проверка после выпуска прошла без отклонений\.$/mu,
    'example covers a release without deviations',
  );
};

const assertExampleRecord = (content: string): void => {
  assert.match(
    content,
    /^Версия: 1\.4\.0 по SemVer \(MAJOR\.MINOR\.PATCH\)\.$/mu,
    'example uses SemVer',
  );
  assert.match(
    content,
    new RegExp(`^Коммит: ${exampleCommit}\\.$`, 'mu'),
    'example records a full commit SHA',
  );
  assert.match(content, /^Среда: учебная — .+\.$/mu, 'example environment is named in words');
  assert.match(
    content,
    /^До выпуска: \[verification\.md\]\(verification\.md\) — .+\.$/mu,
    'example pre-release checks link to verification.md in the same folder',
  );
  assert.match(
    content,
    /^После выпуска: в учебной среде .+\.$/mu,
    'example records the post-release check',
  );
  assert.match(content, /^Черновик записи: .+\.$/mu, 'example names the draft');
  assert.match(
    content,
    /^Решение принял: владелец продукта «Кредитный калькулятор»\.$/mu,
    'a person owns the example decision',
  );
};

const assertExampleReturnPath = (content: string): void => {
  assert.match(
    content,
    /^Условие возврата: если после выпуска .+\.$/mu,
    'example return condition is observable',
  );
  assert.match(
    content,
    new RegExp(
      `^Способ вернуться проверен до выпуска: git tag -a v1\\.4\\.0 -m "limit-credit-amount 1\\.4\\.0"; во временной копии git revert --no-edit ${exampleCommit}; npm ci; npm run check и npm run dev .+\\.$`,
      'mu',
    ),
    'example return method is tested before release',
  );
  assert.match(
    content,
    /^Решение: продолжить выпуск\.$/mu,
    'example records one of the two decisions',
  );
};

const assertExample = (content: string): void => {
  assertExampleHeader(content);
  assertExampleRecord(content);
  assertExampleReturnPath(content);
};

const assertTemplateShape = (content: string): void => {
  assert.match(content, /^# Release: limit-credit-amount$/mu, 'release template title');
  assert.ok(
    content.includes(learningEnvironment),
    'template names the learning environment explicitly',
  );
  assert.ok(content.includes(taskQuestion), 'template names the task question');
  for (const placeholder of templatePlaceholders)
    assert.match(content, placeholder, `template keeps placeholder ${placeholder.source}`);
};

const assertTemplateHasNoAnswer = (content: string): void => {
  assert.doesNotMatch(
    content,
    /Предмет задания|проверка после выпуска (?:нашла|нашли) отклонение|границы суммы|Схема и пример/iu,
    'template does not hint the answer or repeat the example',
  );
  assert.doesNotMatch(
    content,
    /принятое требование, а не|ИИ по (?:вашим|фактам)|git tag|git revert|npm run check|npm run dev|1\.4\.0|4f2c9a1/u,
    'template has no ready basis, draft, return commands or example values',
  );
  assert.doesNotMatch(
    content,
    /^Решение: (?:продолжить выпуск|остановить и вернуться)\.$/mu,
    'template does not contain a ready task decision',
  );
  assert.ok(
    (content.match(/<[^>\n]+>/gu) ?? []).length >= MIN_TEMPLATE_PLACEHOLDERS,
    'template keeps its fill-in fields as placeholders',
  );
};

const assertTemplate = (content: string): void => {
  assertTemplateShape(content);
  assertTemplateHasNoAnswer(content);
};

const assertSelfCheckList = (guide: GuideShape): void => {
  const texts = checkTexts(guide);
  assert.equal(texts.length, selfCheckPatterns.length, 'self-check has five items');
  selfCheckPatterns.forEach((pattern, index) => {
    const text = texts[index];
    assert.ok(text, `self-check item ${index + 1} is present`);
    assert.match(text, pattern, `self-check item ${index + 1}`);
  });
};

const assertSelfCheckVersionFields = (example: string, template: string, actions: string): void => {
  for (const content of [example, template]) {
    assert.match(content, /^Версия: /mu, 'version field is present');
    assert.match(content, /SemVer/u, 'SemVer rule is named');
    assert.match(content, /^Коммит: /mu, 'full commit field is present');
    assert.match(content, /^Среда: /mu, 'environment field is present');
  }
  assert.match(
    actions,
    /выберите версию по SemVer: MAJOR — несовместимые изменения, MINOR — новые возможности с сохранением совместимости, PATCH — исправления с сохранением совместимости/u,
    'the step explains how the student chooses the version',
  );
  assert.match(actions, /git rev-parse HEAD/u, 'the full SHA is read from HEAD');
  assert.match(actions, /учебную среду словами/u, 'the environment is named in words');
};

const assertSelfCheckVerificationLink = (
  example: string,
  template: string,
  actions: string,
): void => {
  for (const content of [example, template])
    assert.match(
      content,
      /^До выпуска: \[verification\.md\]\(verification\.md\) — /mu,
      'pre-release link',
    );
  assert.match(
    actions,
    /свой <code>verification\.md<\/code> из урока «Тестирование и доказательства»/u,
    'the learner opens the verification.md from the testing lesson',
  );
  assert.match(
    actions,
    /ссылку на <code>verification\.md<\/code> относительно <code>release\.md<\/code>/u,
    'the verification link stays relative to release.md',
  );
  assert.match(
    actions,
    /проверки до выпуска на этом коммите/u,
    'pre-release checks are tied to this commit',
  );
};

const assertSelfCheckRehearsal = (example: string, template: string, actions: string): void => {
  for (const content of [example, template]) {
    assert.match(content, /^Условие возврата: /mu, 'return condition field is present');
    assert.match(
      content,
      /^Способ вернуться проверен до выпуска: /mu,
      'return method field is present',
    );
  }
  assert.match(
    actions,
    /git clone &lt;папка кода&gt; &lt;временная папка&gt;/u,
    'the rehearsal clones the code with its history into a temporary folder',
  );
  assert.match(
    actions,
    /git tag -a v&lt;версия&gt; -m "limit-credit-amount &lt;версия&gt;"/u,
    'the tag uses the version chosen by the student in the temporary copy',
  );
  assert.match(
    actions,
    /git revert --no-edit &lt;FULL_SHA&gt;/u,
    'the rehearsal cancels the release commit',
  );
};

const assertSelfCheckRehearsalCommands = (actions: string): void => {
  assert.match(
    actions,
    /Для merge-коммита \(MR слит в базовую ветку кода\):/u,
    'merge commits are named with their mainline parent',
  );
  assert.match(actions, /git revert --no-edit -m 1 &lt;FULL_SHA&gt;/u, 'merge commits use -m 1');
  assert.match(actions, /npm run check/u, 'the practicum build check is named');
  assert.match(actions, /npm run dev/u, 'the practicum run command is named');
  assert.match(
    actions,
    /[Оо]становите <code>npm run dev<\/code> перед следующим шагом/u,
    'npm run dev is stopped before the next step in one phrase',
  );
  assert.match(
    actions,
    /условие возврата — наблюдаемое отклонение, при котором возвращаетесь/u,
    'the step asks the learner to formulate the return condition',
  );
  assert.doesNotMatch(actions, /ограничить|ошибочную правку|ошибочная правка|вернуть правку/iu);
};

const assertSelfCheckFields = (example: string, template: string, actions: string): void => {
  assertSelfCheckVersionFields(example, template, actions);
  assertSelfCheckVerificationLink(example, template, actions);
  assertSelfCheckRehearsal(example, template, actions);
  assertSelfCheckRehearsalCommands(actions);
};

const assertDecisionRecord = (example: string, template: string, actions: string): void => {
  for (const content of [example, template]) {
    assert.match(content, /^После выпуска: /mu, 'post-release check field is present');
    assert.match(content, /^Основание решения: /mu, 'decision basis field is present');
    assert.match(content, /^Решение принял: /mu, 'decision owner field is present');
    assert.match(content, /^Решение: /mu, 'decision field is present');
  }
  assert.ok(
    actions.includes(
      `${taskQuestion} Сверьте наблюдение с принятым требованием и решите: продолжать выпуск или остановить и вернуться. Схема и пример — о другом выпуске; их строки не переносите.`,
    ),
    'the task gives the post-release observation and asks for a decision from the requirement',
  );
  assert.match(
    actions,
    /Запишите в <code>release\.md<\/code> проверку после выпуска, основание из требования, кто и что решил\./u,
    'the learner records the post-release check, basis, human owner and decision',
  );
  assert.match(
    actions,
    /Модель \(ИИ\) можно не использовать: она готовит лишь черновик по вашим фактам и шаблону; решение принимает человек/u,
    'AI is optional and the person decides',
  );
};

const assertLearningEnvironment = (example: string, template: string, actions: string): void => {
  for (const content of [example, template])
    assert.ok(
      content.includes(learningEnvironment),
      'learning environment is marked in the record',
    );
  assert.match(
    example,
    /^Среда: учебная — /mu,
    'example names a learning environment, not a real one',
  );
  assert.match(
    template,
    /^Среда: <учебная среда словами>\.$/mu,
    'template leaves the environment to the student',
  );
  assert.match(
    actions,
    /Учебные события вымышлены, настоящей среды выпуска нет/u,
    'the step says there is no real release environment and the events are fictional',
  );
};

const assertSelfCheckDecision = (example: string, template: string, actions: string): void => {
  assertDecisionRecord(example, template, actions);
  assertLearningEnvironment(example, template, actions);
};

const assertSelfCheckEvidence = (guide: GuideShape): void => {
  const { step, example, template } = lessonParts(guide);
  const actions = step.actions.join('\n');
  assertSelfCheckList(guide);
  assertSelfCheckFields(example, template, actions);
  assertSelfCheckDecision(example, template, actions);
};

export const checkLessonParts = (guide: GuideShape): void => {
  assertLessonFrame(guide, { resultFile: releaseFile, checkItems: 5 });
  const [lessonStep] = guide.steps;
  assert.ok(lessonStep, 'the lesson has its one learning step');
  const { example } = lessonStep;
  assert.ok(example, 'the step carries the worked example');
  const [template] = lessonStep.examples ?? [];
  assert.ok(template, 'the step carries the ready template');
  assert.match(example.label, /Пример/u);
  assert.match(example.label, /учебный/u);
  assert.match(example.content, /^# Release: limit-credit-amount$/mu, 'release example title');
  assertExample(example.content);
  assert.match(template.content, /^# Release: limit-credit-amount$/mu, 'release template title');
  assertTemplate(template.content);
  assertRolesAndAnswer(guide);
  assertSelfCheckEvidence(guide);
  assert.doesNotMatch(
    template.label,
    /скопируйте/u,
    'the template does not tell the learner to overwrite a file',
  );
  assert.match(template.label, /дополните/u, 'the template supplements the learner file');
  assertActions(lessonStep.actions.join('\n'));
  assertNoLimitedDecision(guide);
};
