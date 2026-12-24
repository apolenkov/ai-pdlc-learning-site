import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertLearnerGuideContract,
  stepDisclosures,
} from '../../contract/learner-guide-contract.ts';
import { loadGuides, renderGuide } from '../learner-guide-test-support.ts';

await test('step 5 separates the learner route from collapsed organizer instructions and has an exact-SHA fallback', async () => {
  const guides = await loadGuides();
  const entry = guides['3-star'].steps[1]!;
  const actions = [...entry.actions, ...stepDisclosures(entry)].join('\n');
  const advanced = entry.actions.join('\n');
  assert.doesNotMatch(
    entry.advanced ?? '',
    /<pre><code>git /u,
    'help points to the paired route without duplicating its commands',
  );
  const isDetails = (action: string) => action.trimStart().startsWith('<details');
  const visible = entry.actions.filter((action) => !isDetails(action)).join('\n');
  assert.match(actions, /IMPORT_BASE_BRANCH.*(?:присутствует в fork|есть в вашем форке)/iu);
  assert.match(
    visible,
    /В VS Code:[\s\S]*Git: Clone[\s\S]*В терминале:[^<]*<pre><code>git clone &lt;FORK_REPOSITORY_URL&gt;/u,
    'the clone command is paired with its VS Code action, not relegated to advanced help',
  );
  assert.match(
    visible,
    /В VS Code:[\s\S]*В терминале:<pre><code>git switch &lt;IMPORT_BASE_BRANCH&gt;/u,
    'the issued branch is selected by adjacent UI/terminal alternatives',
  );
  assert.doesNotMatch(
    advanced,
    /git push\b/u,
    'step 5 entry advanced route must not publish directly to any base',
  );
  assert.match(
    actions,
    /<summary>[^<]*Точная проверка[^<]*<\/summary>[\s\S]*git switch &lt;IMPORT_BASE_BRANCH&gt;[\s\S]*git rev-parse HEAD[\s\S]*&lt;IMPORT_BASE_SHA&gt;/u,
    'the exact SHA check must live in the collapsed «Точная проверка» block on the issued branch',
  );
  assert.match(actions, /IMPORT_BASE_SHA[\s\S]{0,240}PLANNING_SHA[\s\S]{0,100}происхожд/iu);
  const r4Instructions = guides['3-star'].steps
    .flatMap((step) => [...step.actions, step.advanced ?? ''])
    .join('\n');
  const r4Commands = [...r4Instructions.matchAll(/<code>([\s\S]*?)<\/code>/gu)]
    .map(([, command]) => command ?? '')
    .join('\n');
  assert.doesNotMatch(
    r4Commands,
    /git push[^\n]*\bupstream\b|git push[^\n]*--force|git push[^\n]*\s-f(?:\s|$)/iu,
    'step 5 must never push to the organizer base or force-push',
  );
  assert.match(actions, /если[^.]{0,160}ветка[^.]{0,100}другую версию[^.]{0,100}останов/iu);
  assert.doesNotMatch(actions, /force/iu);
});

await test('step 5 organizer orientir leaves publication to the linked organizer procedure', async () => {
  const html = await renderGuide('3-star');
  const organizer =
    /<section class="beginner-extra beginner-extra--secondary"><h4>Для организатора[\s\S]*?<\/section>/u.exec(
      html,
    )?.[0] ?? '';
  assert.ok(organizer, 'the collapsed organizer orientir must render on the step 5 guide');
  assert.match(
    organizer,
    /docs\/organizer-stage-4\.md/u,
    'the orientir must keep the link to the full organizer procedure',
  );
  // Every organizer command is its own block: collect them all for the orientir check.
  const snippet = [...organizer.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/gu)]
    .map((match) => match[1] ?? '')
    .join('\n');
  assert.match(snippet, /prepare-course-import\.ts stage/u);
  assert.match(snippet, /prepare-course-import\.ts verify/u);
  assert.match(snippet, /git rev-parse HEAD/u);
  assert.doesNotMatch(
    snippet,
    /git push/u,
    'in the learner checkout origin is the fork, so publishing the issued base stays in docs/organizer-stage-4.md',
  );
  const fallback =
    /<section class="beginner-extra beginner-extra--secondary"><h4>Только если ветка не скопировалась в форк[\s\S]*?<\/section>/u.exec(
      html,
    )?.[0] ?? '';
  assert.match(fallback, /передайте организатору[\s\S]*IMPORT_BASE_BRANCH[\s\S]*IMPORT_BASE_SHA/u);
  assert.doesNotMatch(
    fallback,
    /git push|git fetch|set -eu/u,
    'only the organizer restores the issued base',
  );
  assert.match(fallback, /новую папку[\s\S]*Прежнюю папку оставьте как есть/u);
});

await test('step 5 organizer recovery rejects removal of each original safeguard', async () => {
  for (const safeguard of [
    'origin точно равен FORK_REPOSITORY_URL',
    'upstream точно равен META_REPOSITORY_URL',
    'IMPORT_BASE_BRANCH отсутствует в origin',
    'FETCH_HEAD с IMPORT_BASE_SHA',
    'Любая ошибка останавливает импорт',
    'существующую ветку не перезаписывают',
    'в upstream не отправляют',
  ]) {
    const guides = await loadGuides();
    const entry = guides['3-star'].steps[1]!;
    assert.ok(entry.trouble.includes(safeguard), safeguard);
    entry.trouble = entry.trouble.replace(safeguard, 'проверка удалена');
    assert.throws(
      () => {
        assertLearnerGuideContract(guides);
      },
      /organizer recovery|fail-closed/u,
      safeguard,
    );
  }
});
