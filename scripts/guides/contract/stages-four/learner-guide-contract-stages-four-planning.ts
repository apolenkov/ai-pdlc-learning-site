import assert from 'node:assert/strict';

import type { LearnerGuide, LearnerGuides, LearnerStep } from '../../../learner-guide-types.ts';
import { checkTexts } from '../../check-texts.ts';
import { pairViolations } from '../../rules/course-rules-test-support.ts';
import { collapsedAction, examples } from '../learner-guide-contract-common.ts';

/** The three branch actions pair the UI route, the terminal command and the expected result. */
const assertStageFourBranchPairing = (fourthBranch: LearnerStep): void => {
  const [creation, verification, continuation] = fourthBranch.actions;
  assert.match(
    creation ?? '',
    /В VS Code:[\s\S]*Create new branch[\s\S]*В терминале:<pre><code>git switch -c course\/&lt;LOGIN&gt;\/stage-4-amount-limits<\/code><\/pre>[\s\S]*переключении на новую ветку/u,
    'step 5 must pair branch creation with its command and expected result in the same action',
  );
  assert.match(
    creation ?? '',
    /после успешного отчёта[\s\S]*VS Code или терминал[\s\S]*Замените/u,
    'step 5 must retain the preparation gate, alternative routes and login substitution',
  );
  assert.match(
    verification ?? '',
    /В VS Code:[\s\S]*Source Control[\s\S]*В терминале:<pre><code>git status --short --branch<\/code><\/pre>[\s\S]*## course\/&lt;LOGIN&gt;\/stage-4-amount-limits[\s\S]*без строк файлов[\s\S]*организатору/u,
    'step 5 must pair the clean branch check with exact output and a recovery contact',
  );
  assert.match(
    `${continuation ?? ''} ${fourthBranch.gitNote ?? ''}`,
    /В VS Code:[\s\S]*той же папки требований[\s\S]*Для продолжения диалога в Kilo команда Git не нужна/u,
    'step 5 must resume the same session without inventing a Git command',
  );
};

/** The commands of one action: at most one, without chained shell operators. */
const assertActionCommandTexts = (commands: RegExpExecArray[]): void => {
  assert.ok(commands.length <= 1, 'step 5 branch actions must contain at most one command');
  const texts = commands
    .map(([, command]) => command)
    .filter((command): command is string => command !== undefined);
  for (const command of texts)
    assert.doesNotMatch(command.replaceAll(/&(?:lt|gt);/gu, ''), /\n|;|&&/u);
};

/** Each branch action carries at most one command, without chained shell operators. */
const assertStageFourBranchActions = (fourthBranch: LearnerStep): void => {
  assert.deepEqual(pairViolations({ steps: [fourthBranch] }), []);
  for (const action of fourthBranch.actions)
    assertActionCommandTexts([...action.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/gu)]);
};

/** The planning context keeps both active Changes, the issued base and the pinned service. */
const assertStageFourBranchContext = (fourthText: string): void => {
  for (const change of ['add-reset-and-years-term', 'add-payment-summary']) {
    assert.ok(fourthText.includes(change), `step 5 must preserve active ${change}`);
  }
  assert.match(
    fourthText,
    /IMPORT_BASE_BRANCH/u,
    'step 5 MR must retain the organizer-issued base',
  );
  assert.match(
    fourthText,
    /services\.lock\.yaml/u,
    'step 5 must distinguish the pinned service context',
  );
  assert.match(
    fourthText,
    /пустом наборе основных спецификаций/iu,
    'step 5 must accept empty main specs',
  );
};

/** The fork clone route stands before the project setup skill in the command stream. */
const assertStageFourSkillOrder = (fourth: LearnerGuide, fourthEntryActions: string): void => {
  const commandStream = [fourthEntryActions, ...fourth.steps.map(examples)].join('\n');
  const positions = [/скопируйте свой форк/iu, /setup-analysis-workspace/u].map((pattern) =>
    commandStream.search(pattern),
  );
  assert.ok(
    positions.every((index) => index >= 0),
    'step 5 needs the fork clone route and the project setup skill',
  );
  const [clonePosition, skillPosition] = positions;
  assert.ok(
    clonePosition !== undefined && skillPosition !== undefined && clonePosition < skillPosition,
    'step 5 order must be clone → project setup skill',
  );
};

const assertStageFourBranch = (
  fourth: LearnerGuide,
  fourthText: string,
  fourthEntryActions: string,
): void => {
  const fourthBranch = fourth.steps.find((step) =>
    step.title.startsWith('Создайте ветку для требований'),
  );
  assert.ok(fourthBranch, 'step 5 branch step is missing');
  assertStageFourBranchPairing(fourthBranch);
  assertStageFourBranchActions(fourthBranch);
  assert.doesNotMatch(
    fourthBranch.advanced ?? '',
    /git switch|git status/u,
    'step 5 must not repeat the completed branch actions in a separate terminal route',
  );
  assert.doesNotMatch(
    examples(fourthBranch),
    /git switch|git status --short --branch/u,
    'step 5 analyst branch commands must not render as a visible terminal example',
  );
  assertStageFourBranchContext(fourthText);
  assertStageFourSkillOrder(fourth, fourthEntryActions);
};

/** The three teaching steps carry the agreed inclusive amount bounds. */
const assertStageFourAmountBounds = (fourth: LearnerGuide): void => {
  for (const title of [
    'Откройте задачу шага 5',
    'Обсудите требование с моделью вопросами',
    'Создайте изменение лимита суммы',
  ]) {
    const step = fourth.steps.find((candidate) => candidate.title.startsWith(title));
    assert.ok(step, `step 5: missing ${title}`);
    assert.match(
      examples(step),
      /10 000(?: до |\.\.|–)100 000 000 ₽ включительно/u,
      'step 5 must retain the agreed inclusive amount bounds in task, grill and proposal',
    );
    if (title === 'Обсудите требование с моделью вопросами')
      assert.match(
        step.examples?.[0]?.content ?? '',
        /10 000(?: до |\.\.)100 000 000 ₽ включительно/u,
        'step 5 grill keeps the agreed inclusive amount bounds',
      );
  }
};

/** The effective scenario inventory is explained, never counted as a fixed quota. */
const assertStageFourScenarioInventory = (fourthText: string): void => {
  assert.match(
    fourthText,
    /неизменённ(?:ые|ых)\s*\+\s*заменённ(?:ые|ых)\s*\+\s*нов(?:ые|ых)\s+сценар/iu,
    'step 5 must explain the effective unchanged/replaced/new scenario inventory',
  );
  assert.match(
    fourthText,
    /незавершённы[ех] задач[аи]?[^.]{0,100}(?:во всех|каждого|active Changes)/iu,
    'step 5 must explain that unfinished tasks are counted from each effective Change',
  );
  assert.doesNotMatch(
    fourthText,
    /\d+\s+неизмен[а-яё]+[\s\S]{0,80}\+\s*\d+\s+замен[а-яё]+[\s\S]{0,80}\+\s*\d+\s+нов[а-яё]+[\s\S]{0,80}=\s*\d+\s+сценар/iu,
    'step 5 must not require a fixed scenario quota',
  );
  assert.match(
    fourthText,
    /повтор[ёе]нн(?:ые|ых)\s+MODIFIED-блоки/iu,
    'step 5 must avoid duplicate counting via repeated MODIFIED blocks',
  );
};

const assertStageFourScenarios = (
  guides: LearnerGuides,
  fourth: LearnerGuide,
  fourthText: string,
): void => {
  assertStageFourAmountBounds(fourth);
  assertStageFourScenarioInventory(fourthText);
  const fourthChecklist = checkTexts(guides['3-star']).join(' ');
  assert.match(
    fourthChecklist,
    /(?:\.workspace.*read-?only|\.workspace.*только для чтения)/iu,
    'step 5 handoff must preserve .workspace read-only',
  );
  assert.match(
    fourthText,
    /course\/<LOGIN>\/stage-4-amount-limits/iu,
    'step 5 must preserve planning MR branch anchor',
  );
  assert.doesNotMatch(
    fourthText,
    /уже проходили шаг 5|старой базе|старого поколения|stage-4-import-base|старая personal base|старой import-base/iu,
    'step 5 must not keep prose that exists only for the retired implementation',
  );
};

/** The visible route limits staging to the two planning paths and names the fork. */
const assertStageFourSaveStaging = (fourthSaveVisible: string): void => {
  assert.match(
    fourthSaveVisible,
    /Source Control[\s\S]*openspec\/changes\/limit-credit-amount[\s\S]*docs\/course\/requirements-traceability\.md/u,
    'step 5 visible route must limit staging to the two planning paths',
  );
  assert.match(
    fourthSaveVisible,
    /origin[\s\S]*Поля запроса на слияние/u,
    'step 5 visible route must retain the personal fork and exact MR pair',
  );
  assert.match(
    fourthSaveVisible,
    /origin[^.]{0,80}ваш\p{L}* форк\p{L}*|origin[^.]{0,40}for?k/iu,
    'step 5 visible route names the learner fork as origin',
  );
};

/** The visible route forbids main as the base and a silent force push. */
const assertStageFourSaveBranchRules = (fourthSaveVisible: string): void => {
  assert.match(
    fourthSaveVisible,
    /IMPORT_BASE_BRANCH[\s\S]{0,80}не main/iu,
    'step 5 visible route must name the issued MR base and forbid main',
  );
  assert.match(
    fourthSaveVisible,
    /принудительную отправку[^.]{0,80}останов/iu,
    'step 5 visible route must stop instead of accepting a force push',
  );
};

/** One Reviewer, distinct comment roles and re-review of the current MR head. */
const assertStageFourSaveReviewers = (fourthSaveVisible: string): void => {
  assert.match(
    fourthSaveVisible,
    /одного Reviewer[\s\S]*владельца продукта[\s\S]*список обязательных комментариев:[\s\S]*аналитик[\s\S]*техлид[\s\S]*архитектор[\s\S]*@-упоминаниями/u,
    'step 5 requires one assigned Reviewer and distinct analyst, techlead and architect comment roles',
  );
  assert.match(
    fourthSaveVisible,
    /после Push[\s\S]*Re-request review[\s\S]*единственного назначенного Reviewer[\s\S]*снова[\s\S]*@-упоминаниями[\s\S]*обязательный комментарий[\s\S]*одобряет актуальную версию заново/iu,
    'step 5 reviewers must check the current MR head again after changes',
  );
  assert.match(
    fourthSaveVisible,
    /проверка моделью не считается одобрением человека/iu,
    'step 5 AI review must not count as human approval',
  );
};

/** The visible route orders staging, diff, commit, push, MR, approval and merge; the terminal keeps them too. */
const assertStageFourSaveTerminal = (fourthSave: LearnerStep, fourthSaveVisible: string): void => {
  assert.match(
    fourthSaveVisible,
    /Stage Changes[\s\S]*В терминале:<pre><code>git add openspec\/changes\/limit-credit-amount[\s\S]*git diff --cached[\s\S]*Commit[\s\S]*git commit -m[\s\S]*Push[\s\S]*git push -u origin[\s\S]*New merge request[\s\S]*Approve[\s\S]*Merge/u,
    'step 5 orders staging, the staged diff, commit, publication, MR, approval and merge',
  );
  const fourthSaveAdvanced = fourthSave.advanced ?? '';
  assert.ok(
    fourthSaveAdvanced,
    'step 5 must keep the terminal commit/push sequence in the advanced variant',
  );
  assert.match(
    fourthSaveAdvanced,
    /git add openspec\/changes\/limit-credit-amount/u,
    'step 5 terminal route stages the planning change',
  );
  assert.match(
    fourthSaveAdvanced,
    /git diff --cached/u,
    'step 5 terminal route reviews the staged diff',
  );
  assert.match(
    fourthSaveAdvanced,
    /git push -u origin course\/&lt;LOGIN&gt;\/stage-4-amount-limits/u,
    'step 5 terminal route pushes the analyst branch to the learner fork',
  );
};

const assertStageFourSave = (fourth: LearnerGuide): void => {
  const fourthSave = fourth.steps.find((step) => step.title.startsWith('Сохраните запрос'));
  assert.ok(fourthSave, 'step 5 save step is missing');
  const fourthSaveVisible = fourthSave.actions
    .filter((action) => !collapsedAction(action))
    .join('\n');
  assertStageFourSaveStaging(fourthSaveVisible);
  assertStageFourSaveBranchRules(fourthSaveVisible);
  assertStageFourSaveReviewers(fourthSaveVisible);
  assert.deepEqual(pairViolations({ steps: [fourthSave] }), [], 'step 5 save actions are paired');
  assertStageFourSaveTerminal(fourthSave, fourthSaveVisible);
};

/** Everything step 5 planning needs: the guide data, the guide and the entry actions read first. */
interface StageFourContext {
  guides: LearnerGuides;
  fourth: LearnerGuide;
  fourthText: string;
  fourthEntryActions: string;
}

export const assertStageFourPlanning = ({
  guides,
  fourth,
  fourthText,
  fourthEntryActions,
}: StageFourContext): void => {
  assertStageFourBranch(fourth, fourthText, fourthEntryActions);
  assertStageFourScenarios(guides, fourth, fourthText);
  assertStageFourSave(fourth);
};
