import assert from 'node:assert/strict';

export const designFile = 'openspec/changes/limit-credit-amount/design.md';
export const checkLine =
  'Проверка: 10 000 и 100 000 000 ₽ считаются; 9 999 и 100 000 001 ₽ дают ошибку и «—».';
export const revisitLine = 'Пересмотреть, если:';

export type GuideShape = {
  summary: string;
  output: string;
  check: string[];
  checkAnswer?: string;
  steps: {
    example?: { content: string; label: string };
    examples?: { content: string; label: string }[];
    actions: string[];
  }[];
};
const section = (content: string, title: string): string => {
  const marker = `## ${title}\n`;
  const start = content.indexOf(marker);
  assert.ok(start >= 0, `section ${title} is present`);
  const bodyStart = start + marker.length;
  const nextSection = content.indexOf('\n## ', bodyStart);
  const nextAdr = content.indexOf('\n### ', bodyStart);
  const ends = [nextSection, nextAdr].filter((index) => index >= 0);
  return content.slice(bodyStart, ends.length ? Math.min(...ends) : content.length);
};

const assertComparison = (content: string, labels: string[]): void => {
  const decisions = section(content, 'Decisions');
  assert.match(decisions, /^Критерии и оценка:$/mu, 'criteria assessment heading');
  for (const label of labels) {
    assert.match(
      decisions,
      new RegExp(`^- ${label}: А — .+; Б — .+\\.$`, 'mu'),
      `short assessment of A and B for criterion ${label}`,
    );
  }
  const lines = decisions.split('\n').filter((line) => /^- .+: А — .+; Б — /.test(line));
  assert.equal(lines.length, labels.length, 'one short comparison line per criterion');
};

const assertDesignLines = (content: string, template: boolean): void => {
  for (const heading of [
    'Context',
    'Goals / Non-Goals',
    'Decisions',
    'Risks / Trade-offs',
    'Migration Plan',
    'Open Questions',
  ])
    assert.match(content, new RegExp(`^## ${heading}$`, 'mu'), `OpenSpec section ${heading}`);
  assert.ok(
    content.includes('Требование: intent-2-credit-limit.md; изменение: proposal.md.'),
    'links to the requirement and the change',
  );
  assert.match(
    content,
    /Формула и локальный расчёт остаются в браузере\./u,
    'local calculation context',
  );

  const decisions = section(content, 'Decisions');
  assert.match(decisions, /^Вариант А\. /mu, 'option A');
  assert.match(decisions, /^Вариант Б\. /mu, 'option B');
  assert.match(decisions, template ? /^Решение: <А или Б>\.$/mu : /^Решение: А\.$/mu);

  // Nygard ADR: heading, status, context in plain words, decision, good and bad consequences.
  const adr =
    /^### ADR-001: (.+)$[\s\S]*?^Status: proposed$[\s\S]*?^Context: (.+)$[\s\S]*?^Decision: (.+)$[\s\S]*?^Consequences: (.+)$/mu.exec(
      content,
    );
  assert.ok(adr, 'ADR-001 has a title and separate Status, Context, Decision, Consequences lines');
  assert.ok(adr[1]!.trim().length > 5, 'ADR title is meaningful');
  assert.ok(adr[2]!.trim().length > 10, 'ADR context is written in words');
  assert.doesNotMatch(adr[2]!, /see Context/u, 'ADR context is translated and written in place');
  assert.match(adr[4]!, /плюсы — .+/u, 'ADR names good consequences');
  assert.match(adr[4]!, /минусы — .+/u, 'ADR names bad consequences');
  assert.doesNotMatch(
    adr[4]!,
    /границы из кода/u,
    'a source requirement is not written into the ADR consequences',
  );

  const risks = section(content, 'Risks / Trade-offs');
  assert.match(risks, /Цена выбранного варианта/u, 'risks name the cost of the chosen option');
  assert.match(risks, /^Пересмотреть, если: .+$/mu, 'revisit condition');
  const migration = section(content, 'Migration Plan');
  assert.match(
    migration,
    /^Проверка: 10 000 и 100 000 000 ₽ считаются; 9 999 и 100 000 001 ₽ дают ошибку и «—»\.$/mu,
    'post-implementation check',
  );

  const questions = section(content, 'Open Questions');
  assert.match(
    questions,
    /владел[а-яё]+ продукта/iu,
    'failure behavior stays with the product owner',
  );
};

const assertExample = (content: string): void => {
  assertDesignLines(content, false);
  assert.match(
    content,
    /Учебное ограничение: доступ к системе банка закрыт, границы странице отдаёт сервис калькулятора\./u,
    'context marks the closed bank access as a learning constraint',
  );
  const decisions = section(content, 'Decisions');
  assert.match(
    decisions,
    /^Вариант А\. Страница проверяет сумму сама по полученным границам: сумма не уходит из браузера, ответ сразу; минус — страница может держать устаревшие границы\.$/mu,
  );
  assert.match(
    decisions,
    /^Вариант Б\. Сервис проверяет сумму по свежим границам: границы всегда новые; минусы — сумма уходит на сервер, без связи проверки нет\.$/mu,
  );
  assertComparison(content, [
    'Данные человека',
    'Свежесть границ',
    'Работа без связи',
    'Проверяемость',
  ]);
  assert.match(content, /^### ADR-001: Проверять сумму на странице/mu);
};

const assertTemplate = (content: string): void => {
  assertDesignLines(content, true);
  assert.match(content, /^Вариант А\. При каждом открытии страницы: /mu);
  assert.match(content, /^Вариант Б\. По расписанию с хранением последних значений: /mu);
  assertComparison(content, [
    'Свежесть границ',
    'Работа без связи',
    'Сложность сопровождения',
    'Проверяемость',
  ]);
  assert.match(content, /^### ADR-001: <название решения>$/mu);
  assert.match(content, /^Consequences: плюсы — <\.\.\.>; минусы — <\.\.\.>\.$/mu);
  assert.match(content, /^- \[Цена выбранного варианта: /mu);
  assert.match(content, /^Пересмотреть, если: </mu);
};

const assertSelfCheckEvidence = (guide: GuideShape): void => {
  const step = guide.steps[0]!;
  const example = step.example!.content;
  const template = step.examples![0]!.content;
  assert.equal(guide.check.length, 5, 'five self-check items');
  const asks = guide.check.join('\n');
  // Every question is answered by lines present in both the example and the template.
  if (/два настоящих варианта/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /Вариант А\./u);
      assert.match(content, /Вариант Б\./u);
      assert.match(content, /Критерии и оценка:/u);
      assert.match(content, /: А — .+; Б — /u);
    }
  if (/записана проверка/u.test(asks))
    for (const content of [example, template]) assert.ok(content.includes(checkLine));
  if (/В ADR есть заголовок/u.test(asks))
    for (const content of [example, template]) {
      assert.match(content, /^### ADR-001: /mu);
      assert.match(content, /^Status: proposed$/mu);
      assert.match(content, /^Context: /mu);
      assert.match(content, /^Decision: /mu);
      assert.match(content, /^Consequences: .*плюсы — .*минусы — /mu);
      assert.match(content, /Цена выбранного варианта/u);
    }
  if (/условия пересмотра/u.test(asks))
    for (const content of [example, template]) assert.ok(content.includes(revisitLine));
  if (/Сохранены разделы/u.test(asks))
    for (const content of [example, template])
      for (const heading of [
        'Context',
        'Goals / Non-Goals',
        'Decisions',
        'Risks / Trade-offs',
        'Migration Plan',
        'Open Questions',
      ])
        assert.match(content, new RegExp(`^## ${heading}$`, 'mu'));
};

export const checkLessonParts = (guide: GuideShape): void => {
  assert.ok(guide.summary.trim(), 'goal: summary is present');
  assert.ok(guide.output.includes(designFile), 'result: concrete file name is named');
  assert.equal(guide.steps.length, 1, 'lesson has one route step and one learning step');
  const step = guide.steps[0]!;
  assert.ok(step.example, 'example: the design.md example is present');
  assert.match(step.example.label, /Пример/u);
  assertExample(step.example.content);
  assert.ok(step.examples?.length, 'task: the ready template is present');
  assert.match(step.examples[0]!.content, /^# Design: limit-credit-amount$/mu);
  assertTemplate(step.examples[0]!.content);
  assertSelfCheckEvidence(guide);
  assert.ok(
    step.actions.some((action) =>
      action.includes('npm exec openspec -- instructions design --change limit-credit-amount'),
    ),
    'task: one command is given',
  );
  const actionText = step.actions.join('\n');
  assert.match(actionText, /Откройте свой черновик/u, 'the student keeps the step 5 draft');
  assert.match(actionText, /дополните недостающее, уже написанное сохраните/u);
  assert.match(actionText, /Если файла нет, создайте его из шаблона/u);
  assert.match(
    actionText,
    /показывает разделы OpenSpec, но файл не создаёт и блок ADR не добавляет/u,
  );
  assert.match(actionText, /examples\/credit-calculator-intents\/intent-2-credit-limit\.html/u);
  assert.match(
    actionText,
    /examples\/credit-calculator-intents\/intent-2-credit-limit\.md/u,
    'direct markdown',
  );
  assert.doesNotMatch(actionText, /credit-calculator-intents\/README\.(?:html|md)/u);
  assert.match(actionText, /Решите сами/u);
  assert.match(
    actionText,
    /Решите сами, когда калькулятор получает новые лимиты\. Схема и пример разбирают другое решение/u,
    'the task names its own question and keeps the example apart',
  );
  const exampleText = guide.steps[0]?.example?.content ?? '';
  const template = guide.steps[0]?.examples?.[0];
  assert.match(exampleText, /^Вопрос: где проверять сумму\?$/mu);
  assert.match(template?.content ?? '', /^Вопрос: когда калькулятор получает новые лимиты\?$/mu);
  assert.doesNotMatch(
    template?.label ?? '',
    /скопируйте/u,
    'the template does not replace the draft of step 5',
  );
  assert.match(actionText, /Модель \(ИИ\)/u, 'human decision and AI draft are separated');
  assert.match(actionText, /коммитом/u, 'the changed design.md is saved with a commit');
  assert.match(actionText, /запрос на слияние \(Merge Request, MR\) с комментарием архитектора/u);
  assert.match(actionText, /PLANNING_SHA/u, 'the practicum takes the new planning SHA');
  assert.ok(guide.check.length >= 4 && guide.check.length <= 6, 'self-check: 4–6 items');
  assert.ok(guide.checkAnswer?.trim(), 'self-check: worked answer is present');
  assert.match(guide.checkAnswer!, /В задании два варианта/u);
  assert.match(guide.checkAnswer!, /при каждом открытии страницы/iu);
  assert.match(guide.checkAnswer!, /по расписанию с хранением последних значений/iu);
  assert.match(guide.checkAnswer!, /А лучше/u, 'worked answer compares when A is better');
  assert.match(guide.checkAnswer!, /Б — когда/u, 'worked answer compares when B is better');
  assert.doesNotMatch(
    guide.checkAnswer!,
    /открывает системе банка прямой доступ|gives the bank system direct access/u,
    'access direction is not reversed',
  );
  assert.doesNotMatch(guide.summary, /этого достаточно архитектору до кода/u);
};
