import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { movedAnchor } from '../../../../docs/pages/sdlc-development/guides/moved-anchors.ts';
import { crumbItems } from '../../../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import { routeState } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import { nextStep } from '../../../../docs/pages/sdlc-development/route-strip/path.ts';
import { renderStrip, STEPS } from '../../../../docs/pages/sdlc-development/route-strip/strip.ts';
import {
  loadGuides,
  readGuideSource,
  renderedStepHtml,
  renderGuide,
} from '../learner-guide-test-support.ts';

await test('the delivery practicum renders seven role-led steps after step 5 and an archive after merge', async () => {
  const guide = (await loadGuides()).delivery;
  const html = await renderGuide('delivery');
  assert.equal((html.match(/<li id="step-\d{2}">/gu) ?? []).length, 7);
  assert.equal((html.match(/<figure class="course-figure /gu) ?? []).length, 3);
  assert.match(renderedStepHtml(html, 1)!, /Вход —[\s\S]*Выход —/u);
  for (const step of guide.steps) {
    assert.ok(
      step.actions.every((action) => /^(Разработчик|Аналитик|Вместе) —/u.test(action)),
      `${step.title}: every action identifies its owner`,
    );
    assert.equal(step.model, undefined);
    assert.equal(step.screenshots, undefined);
  }
  const rail = renderStrip(STEPS, routeState(STEPS, 'delivery', new Set()), 'delivery');
  assert.match(
    rail,
    /course-route__edge--prev" href="a1-architecture\.html"/u,
    'the practicum leads back past the branch fork to step 5',
  );
  assert.match(
    rail,
    /course-route__edge--next" href="t1-testing\.html"/u,
    'the next step after the practicum is the testing lesson',
  );
  const crumbs = crumbItems({
    home: { label: 'Карта PDLC', href: '../../../../' },
    stage: { label: 'Реализация', href: 'd1-delivery.html' },
  });
  assert.equal(crumbs.at(-1)?.label, 'Реализация', 'the only page of a stage is its last crumb');
  assert.match(
    renderedStepHtml(html, 2)!,
    /course\/&lt;LOGIN&gt;\/stage-4-limit-credit-amount/u,
    'the personal branch placeholder remains visible in the result',
  );
  assert.equal(nextStep(STEPS, 'delivery')?.id, 'testing');
  assert.doesNotMatch(html, /id="implementation"|href="#implementation"/u);
  const review = renderedStepHtml(html, 4)!;
  assert.match(review, /новую задачу Kilo без истории реализации/u);
  assert.match(review, /Ничего не правь/u);
  assert.match(review, /файлом и строкой/u);
  assert.match(renderedStepHtml(html, 5)!, /Модель одобрение не даёт/u);
  const people = renderedStepHtml(html, 5)!;
  assert.match(people, /Учебный пример: числа, SHA и события вымышлены/u);
  assert.match(people, /лист доказательств к запросу/u);
  assert.doesNotMatch(people, /Pipelines/u);
  const merge = renderedStepHtml(html, 6)!;
  assert.ok(
    renderedStepHtml(html, 2)?.includes(
      'git push fork HEAD:refs/heads/course/&lt;LOGIN&gt;/stage-4-code-base',
    ),
  );
  assert.doesNotMatch(merge, /stage-4-limit-credit-amount → main|git pull --ff-only fork main/u);
  assert.match(
    merge,
    /В GitLab: в форке кода[\s\S]*course\/&lt;LOGIN&gt;\/stage-4-limit-credit-amount → course\/&lt;LOGIN&gt;\/stage-4-code-base[\s\S]*в форке требований[\s\S]*course\/&lt;LOGIN&gt;\/stage-4-amount-limits → main/u,
  );
  assert.match(merge, /два MR[\s\S]*main[\s\S]*форка/u);
  assert.match(
    merge,
    /MR созданы\. Проверьте вкладку Pipelines своего запроса: если CI в форке не запускается, проверка локальная/u,
  );
  assert.match(merge, /Учебный пример: SHA, ветки и события вымышлены/u);
  assert.match(merge, /сверка версии/u);
  assert.match(
    merge,
    /git rev-parse HEAD refs\/remotes\/fork\/course\/example\/stage-4-code-base\n4d2c1b0a9f8e7d6c5b4a39281706f5e4d3c2b1a0\n4d2c1b0a9f8e7d6c5b4a39281706f5e4d3c2b1a0/u,
  );
  assert.doesNotMatch(
    merge,
    /refs\/remotes\/fork\/course\/example\/stage-4-code-base[ \t]+4d2c1b0a/u,
  );
  const archive = renderedStepHtml(html, 7)!;
  assert.match(archive, /после слияния[\s\S]*npm exec openspec -- archive limit-credit-amount/u);
  assert.match(archive, /--skip-specs<\/code> не используйте/u);
  assert.match(archive, /Учебный пример: имена, даты и события вымышлены/u);
  assert.match(archive, /результат архива/u);
  assert.match(archive, /пара SHA совпала/u);
  assert.doesNotMatch(archive, /две пары SHA совпали/u);
  assert.deepEqual(guide.steps[6]!.actionHeadings, {
    1: 'Подготовьте ветку',
    2: 'Архивируйте изменения',
    4: 'Проверьте и отправьте архив',
    6: 'Примите архив и обновите main',
  });
  assert.match(
    guide.steps[6]!.advanced ?? '',
    /после MR, сверки аналитика и Merge перед переключением/u,
  );
  assert.match(
    archive,
    /Аналитик —[\s\S]*specs\/credit-calculator\/spec\.md[\s\S]*changes\/archive\//u,
  );
  assert.match(archive, /p1-zachem\.html#step-05/u);
  assert.equal(
    movedAnchor('/ru/guides/index.html', 'implementation'),
    'd1-delivery.html',
    'the old link of the map opens the practicum',
  );
});

await test('the practicum preserves copied implementation instructions and delivery safeguards', async () => {
  const source = await readGuideSource();
  const guide = (await loadGuides()).delivery;
  const r4 = [
    guide.summary,
    ...guide.steps.flatMap((step) => [
      ...step.actions,
      step.advanced ?? '',
      step.example?.content ?? '',
      ...(step.examples ?? []).map((example) => example.content),
    ]),
  ].join('\n');
  for (const name of ['add-reset-and-years-term', 'add-payment-summary', 'limit-credit-amount'])
    assert.ok(r4.includes(name));
  for (const placeholder of ['REQUIREMENTS_ROOT', 'CODE_ROOT', 'PLANNING_SHA', 'SERVICE_SHA'])
    assert.ok(r4.includes(`<${placeholder}>`));
  assert.match(r4, /Разрешаю реализацию согласованного плана через Apply/u);
  assert.match(
    r4,
    /не меняй остальные файлы планирования, закреплённую версию сервиса и снимки \.workspace/u,
  );
  assert.match(r4, /tasks\.md только после подтверждения соответствующих задач проверками/u);
  assert.match(r4, /Число автотестов не равно числу сценариев/u);
  assert.match(r4, /Одобрение в MR даёт только владелец продукта и только после подтверждения/u);
  const merge = renderedStepHtml(await renderGuide('delivery'), 6)!;
  const visibleMergeCommands = guide.steps[5]!.actions.flatMap((action) =>
    [...action.matchAll(/<pre><code>([^<]+)<\/code><\/pre>/gu)].map(([, command]) => command),
  );
  assert.equal(
    visibleMergeCommands.length,
    0,
    'detailed merge commands live in the collapsed «Дополнительно» details',
  );
  const mergeCommands = [
    ...(guide.steps[5]!.advanced ?? '').matchAll(/<pre><code>([^<]+)<\/code><\/pre>/gu),
  ].map(([, command]) => command);
  assert.deepEqual(mergeCommands, [
    'git push -u fork course/&lt;LOGIN&gt;/stage-4-limit-credit-amount',
    'git push -u origin course/&lt;LOGIN&gt;/stage-4-amount-limits',
    'git status --short',
    'git fetch fork',
    'git switch --track fork/course/&lt;LOGIN&gt;/stage-4-code-base',
    'git pull --ff-only fork course/&lt;LOGIN&gt;/stage-4-code-base',
    'npm ci',
    'git rev-parse HEAD refs/remotes/fork/course/&lt;LOGIN&gt;/stage-4-code-base',
    'git status --short',
    'git switch main',
    'git pull --ff-only origin main',
    'git rev-parse main refs/remotes/origin/main',
  ]);
  assert.match(merge, /Вся ветка требований включает принятое изменение/u);
  assert.match(
    merge,
    /В GitLab:[\s\S]*техлид нажимает Merge[\s\S]*В терминале: команда Git для принятия MR не нужна/u,
  );
  assert.doesNotMatch(
    r4,
    /только подтверждённое одобрение|организатор сначала подготавливает main|не разрешает merge/u,
  );
  const archiveActions = [guide.steps[6]!.actions.join('\n'), guide.steps[6]!.advanced ?? ''].join(
    '\n',
  );
  assert.equal(
    guide.steps[6]!.actions.some((action) => action.includes('<pre><code>')),
    false,
    'detailed archive commands live in the collapsed «Дополнительно» details',
  );
  assert.match(archiveActions, /только существующие реализованные и проверенные изменения/u);
  assert.match(archiveActions, /отсутствующие Changes не создавайте/u);
  assert.match(archiveActions, /Флаг <code>--skip-specs<\/code> не используйте/u);
  assert.match(
    archiveActions,
    /В GitLab:[\s\S]*MR[\s\S]*В терминале: команда Git для создания MR не нужна/u,
  );
  assert.match(r4, /отдельные коммиты/u);
  assert.match(r4, /полный SHA каждого коммита/u);
  assert.match(r4, /сравните локальные и удалённые SHA обоих репозиториев/u);
  assert.match(r4, /сохранности всех изменений вне удаляемых папок/u);
  assert.match(r4, /неопубликованные коммиты, untracked и нужные ignored-файлы/u);
  assert.match(r4, /git worktree remove/u);
  assert.match(r4, /без force/u);
  assert.match(
    await renderGuide('delivery'),
    /Разрешаю реализацию согласованного плана через Apply/u,
    'the copied prompt must render in the practicum',
  );
  assert.doesNotMatch(
    source,
    /(?:const|let|var) implementationContinuation =/u,
    'step 5 must not keep the migrated implementation block',
  );
  for (const id of ['1', '2', '3', '3-star'])
    assert.doesNotMatch(
      await renderGuide(id),
      /Разрешаю реализацию согласованного плана через Apply/u,
    );
});

const topLevelListItems = (list: string, title: string): string[] => {
  assert.match(list, /^<ol>[\s\S]*<\/ol>$/u, `${title}: details keep an ordered list`);
  const items: string[] = [];
  let listDepth = 0;
  let start = -1;
  for (const tag of list.matchAll(/<(\/?)(ol|li)\b[^>]*>/gu)) {
    const closing = tag[1] === '/';
    const name = tag[2];
    const index = tag.index ?? 0;
    if (name === 'ol') {
      listDepth += closing ? -1 : 1;
      continue;
    }
    if (listDepth !== 1) continue;
    if (!closing) start = index + tag[0].length;
    else if (start >= 0) {
      items.push(list.slice(start, index));
      start = -1;
    }
  }
  return items;
};

await test('practicum preparation, merge and archive keep one command per action and UI before terminal', async () => {
  const guide = (await loadGuides()).delivery;
  const checkAction = (where: string, action: string, requireCommand: boolean): void => {
    const commands = [...action.matchAll(/<pre><code>([^<]+)<\/code><\/pre>/gu)].map(
      ([, command]) => command!,
    );
    if (requireCommand) assert.equal(commands.length, 1, `${where}: each action has one command`);
    else assert.ok(commands.length <= 1, `${where}: each action has at most one command`);
    assert.ok(
      commands.every((command) => !/[\r\n]/u.test(command)),
      `${where}: each command occupies a single line`,
    );
    if (/В (?:GitLab|VS Code):/u.test(action))
      assert.match(
        action,
        /В (?:GitLab|VS Code):[\s\S]*В терминале:/u,
        `${where}: interface line goes before the terminal line`,
      );
    if (commands.length > 0)
      assert.match(action, /в\s+терминале/iu, `${where}: the action says where to run the command`);
  };
  for (const step of [guide.steps[1]!, guide.steps[5]!, guide.steps[6]!])
    for (const [index, action] of step.actions.entries())
      checkAction(`${step.title} action ${index + 1}`, action, false);
  for (const step of [guide.steps[5]!, guide.steps[6]!]) {
    assert.ok(step.advanced, `${step.title}: details keep commands`);
    assert.ok(
      step.actions.every((action) => !action.includes('<pre><code>')),
      `${step.title}: visible actions stay free of command blocks`,
    );
    const items = topLevelListItems(step.advanced, step.title);
    assert.ok(items.length > 0, `${step.title}: details contain actions`);
    for (const [index, action] of items.entries())
      checkAction(`${step.title} details ${index + 1}`, action, !/<ol\b/u.test(action));
  }
});

await test('model assistance preserves personal branches, existing MR and current human reviews', async () => {
  const guides = await loadGuides();
  const r1 = JSON.stringify(guides['1'].steps[4]!.model);
  assert.match(r1, /той же ветке шага 1/u);
  assert.match(r1, /разница изменилась[\s\S]*актуальную версию/u);
  const r2 = JSON.stringify(guides['2'].steps[6]!.model);
  assert.match(r2, /той же ветке шага 2[\s\S]*существующий запрос/u);
  assert.match(
    r2,
    /владелец продукта заново ставит одобрение, аналитик и техлид — комментарии к актуальной версии/u,
  );
  assert.match(r2, /Модель одобрение не даёт/u);
  assert.match(r2, /неверной целевой ветке[\s\S]*остановитесь[\s\S]*запишите как «ожидает»/u);
  for (const id of ['1', '2'] as const)
    assert.doesNotMatch(
      JSON.stringify(guides[id].steps),
      /пустой коммит не нужен/u,
      `${id}: no negation without a risk`,
    );
});
