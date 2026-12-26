import assert from 'node:assert/strict';

import type { LearnerGuides, LearnerStep } from '../../learner-guide-types.ts';
import { collapsedAction, examples, prose } from './learner-guide-contract-common.ts';

/** The visible entry route branches from the accepted step 2 branch through VS Code. */
const assertStageThreeVisibleEntry = (id: string, visibleEntry: string): void => {
  assert.match(
    visibleEntry,
    /VS Code/iu,
    `${id}: the happy path creates the branch through VS Code`,
  );
  assert.match(
    visibleEntry,
    /ту же папку|той же папке|той же рабочей копии/iu,
    `${id}: continuous entry must keep the same learner checkout`,
  );
  assert.match(
    visibleEntry,
    /course\/your_login\/stage-2-reset/u,
    `${id}: continuous entry must branch from the accepted step 2 branch`,
  );
  assert.match(
    visibleEntry,
    /course\/your_login\/stage-3-reset-years/u,
    `${id}: continuous entry must name the personal step 3 branch`,
  );
  assert.doesNotMatch(
    visibleEntry,
    /git (?:clone|checkout|cat-file)|FULL_R2_SHA|\br2_sha\b|stage-1-error-result|stage-3-import-base/iu,
    `${id}: another clone, a manual SHA and the retired step 1 detour stay out of the visible route`,
  );
};

const assertStageThreeEntry = (guides: LearnerGuides): { id: string; entry: LearnerStep } => {
  const id = '3';
  // UI and CLI share each action; both branch from the reviewed step 2 checkout.
  // Exact-SHA output stays secondary diagnostics, never a required manual input.
  const entry = guides[id].steps[1];
  assert.ok(entry, `${id}: missing entry step`);
  const visibleEntry = entry.actions.filter((action) => !collapsedAction(action)).join('\n');
  assertStageThreeVisibleEntry(id, visibleEntry);
  const creation = entry.actions.find((action) => action.includes('git switch -c'));
  assert.match(
    creation ?? '',
    /В VS Code:[\s\S]*Create new branch[\s\S]*В терминале:<pre><code>git switch -c course\/your_login\/stage-3-reset-years/u,
  );
  assert.doesNotMatch(
    examples(entry),
    /git clone|git switch -c|git cat-file|git show --stat|stage-[23]-import-base/iu,
    `${id}: continuous entry must not require another clone or import base`,
  );
  return { id, entry };
};

const assertStageThreeTerminal = (id: string, entry: LearnerStep): void => {
  const terminal = entry.advanced ?? '';
  assert.match(
    terminal,
    /git status --short --branch[\s\S]*git switch -c course\/your_login\/stage-3-reset-years[ \t]*(?:\n|<|#)[\s\S]*git status --short --branch/u,
    `${id}: the advanced variant verifies the accepted step 2 branch, creates step 3 from it and checks again`,
  );
  assert.doesNotMatch(
    terminal,
    /\br2_sha\b|FULL_R2_SHA|git cat-file|stage-1-error-result/iu,
    `${id}: the advanced variant drops the SHA/cat-file ceremony and never detours through step 1`,
  );
  assert.doesNotMatch(
    terminal,
    /git clone|stage-[23]-import-base/iu,
    `${id}: continuous entry must not require another clone or import base`,
  );
  assert.match(
    prose(entry),
    /не (?:используйте|подставляйте) main/iu,
    `${id}: recovery must forbid substituting main`,
  );
};

/** The init step names the OpenSpec artifacts and promises not to touch the checkout skills. */
const assertStageThreeInitText = (initStep: LearnerStep): void => {
  const initText = prose(initStep);
  assert.match(initText, /openspec\/config\.yaml/u, 'the init config artifact must be named');
  assert.match(initText, /openspec\/specs\/\.gitkeep/u, 'the init specs placeholder must be named');
  assert.match(
    initText,
    /\.agents\/skills\//u,
    'the learner must know where to look for the project skills',
  );
  assert.match(
    initText,
    /init[^.]{0,160}(?:не созда\p{L}*|не (?:меня\p{L}*|трога\p{L}*|изменя\p{L}*))|(?:не созда\p{L}*|не (?:меня\p{L}*|трога\p{L}*|изменя\p{L}*))[^.]{0,80}init/iu,
    'the step must state that init does not create or modify the checkout skills',
  );
};

/** The standalone reference, the first Change, the rule replacement and the inherited scenarios. */
const assertStageThreeStandaloneReference = (third: string): void => {
  assert.match(
    third,
    /отдельн\p{L}*[^.]{0,120}учебн\p{L}* образ\p{L}*/iu,
    'step 3 must keep the standalone reference distinct from the continuous checkout',
  );
  assert.match(
    third,
    /openspec new change add-reset-and-years-term/u,
    'manual step 3 must explain initial Change creation',
  );
  assert.match(third, /AGENTS\.md/u, 'step 3 must replace stage-1 rules explicitly');
  assert.match(
    third,
    /8\s*\/\s*8|восемь сценариев/iu,
    'step 3 must account for inherited step 2 scenarios',
  );
};

/** The retired per-tool init flags and their artifacts stay out of step 3. */
const assertStageThreeNoPerToolInit = (third: string): void => {
  assert.doesNotMatch(third, /--tools kilocode/u, 'the false kilocode init flag must not return');
  assert.doesNotMatch(third, /--tools opencode/u, 'the OpenCode init flag stays out of stage 3');
  assert.doesNotMatch(
    third,
    /\.kilocode|opsx/iu,
    'init --tools none creates no .kilocode directory and no /opsx workflow',
  );
};

const assertStageThreeChanges = (guides: LearnerGuides): void => {
  const third = prose(guides['3']);
  assert.match(
    third,
    /openspec init/u,
    'manual step 3 must prepare the existing Markdown checkout',
  );
  const initStep = guides['3'].steps.find(
    (step) => step.title === 'Обновите правила и подготовьте OpenSpec',
  );
  assert.ok(initStep, 'step 3 init step is missing');
  assert.match(
    initStep.example?.content ?? '',
    /openspec init --tools none/u,
    'step 3 visible init command creates only the OpenSpec root and generates no agent tooling',
  );
  assertStageThreeNoPerToolInit(third);
  assertStageThreeInitText(initStep);
  assertStageThreeStandaloneReference(third);
  const thirdSave = guides['3'].steps.find((step) =>
    step.title.startsWith('Проверьте выбранные правки'),
  );
  assert.ok(thirdSave, 'step 3 save step is missing');
  assert.match(
    thirdSave.advanced ?? '',
    /if \[ -f ai\/request\.md \]; then git add -- ai\/request\.md; fi/u,
    'step 3 must conditionally stage the existing updated AI request',
  );
};

/** step 3: entry route, OpenSpec init, Changes, saving. */
export const assertStageThree = (guides: LearnerGuides): void => {
  const { id, entry } = assertStageThreeEntry(guides);
  assertStageThreeTerminal(id, entry);
  assertStageThreeChanges(guides);
};

const assertStrictMrFields = ({
  id,
  content,
  source,
  base,
}: {
  id: string;
  content: string;
  source: string;
  base: string;
}): void => {
  if (id !== '3-star') return;
  assert.ok(
    content.split('\n').includes(`source: ${source}`),
    `${id}: source field uses the strict single-line form`,
  );
  assert.ok(
    content.split('\n').includes(`base: ${base}`),
    `${id}: base field uses the strict single-line form`,
  );
};

/** Each MR example names exactly one source and personal base branch. */
export const assertMrSourceAndBase = (guides: LearnerGuides): void => {
  for (const [id, source, base] of [
    ['2', 'course/your_login/stage-2-reset', 'course/your_login/stage-1-error-result'],
    ['3', 'course/your_login/stage-3-reset-years', 'course/your_login/stage-2-reset'],
    ['3-star', 'course/<LOGIN>/stage-4-amount-limits', '<IMPORT_BASE_BRANCH>'],
  ] as const) {
    const fields = guides[id].steps
      .flatMap((step) => [step.example, ...(step.examples ?? [])])
      .map((example) => example?.content ?? '')
      .filter((content) => /^source(?: \(исходная ветка\))?:/mu.test(content));
    assert.equal(fields.length, 1, `${id}: exactly one explicit MR source/base pair is required`);
    const field = fields[0];
    assert.ok(field, `${id}: the MR example text is present after the count check`);
    assert.equal(
      /^source(?: \(исходная ветка\))?:\s*(\S+)\s*$/mu.exec(field)?.[1],
      source,
      `${id}: incorrect MR source field`,
    );
    assert.equal(
      /^base(?: \(целевая ветка\))?:\s*(\S+)\s*$/mu.exec(field)?.[1],
      base,
      `${id}: incorrect personal MR base field`,
    );
    assertStrictMrFields({ id, content: field, source, base });
  }
};
