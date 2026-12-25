import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { steps as roleSteps } from '../../../docs/pages/sdlc-development/guides/content/stage-0/stage-0-step-roles.ts';
import { steps as commitSteps } from '../../../docs/pages/sdlc-development/guides/content/stage-0a/stage-0a-local-commits.ts';
import { approval } from '../../../docs/pages/sdlc-development/guides/content/stage-2/stage-2-approval.ts';
import { steps as mapSteps } from '../../../docs/pages/sdlc-development/guides/content/stage-3-star/preparation/stage-3-star-preparation-step-map.ts';
import { stage as architecture } from '../../../docs/pages/sdlc-development/guides/content/stage-architecture.ts';
import { stage as testing } from '../../../docs/pages/sdlc-development/guides/content/stage-testing.ts';
import { loadCatalog } from '../../i18n/edition/catalogs.ts';
import { withoutTags } from '../../lib/html-text.ts';
import { addFigureFlows } from './figure-flow.ts';

const ROOT = process.cwd();
const STYLES = 'docs/pages/sdlc-development/guides/learning-enhancements/06-course-figures.css';

/** How one character changes the brace depth: +1 opens, -1 closes, anything else keeps it. */
const DEPTH_STEP: Readonly<Record<string, number>> = { '{': 1, '}': -1 };

/** Declarations of the block a screen condition opens: the braces are counted, so indenting and wrapping are free. */
const blockOf = (css: string, head: string): string => {
  const at = css.indexOf(head);
  assert.ok(at >= 0, `${head}: the screen condition is in the styles`);
  const open = css.indexOf('{', at);
  let depth = 0;
  let end = -1;
  for (let index = open; index < css.length && end < 0; index += 1) {
    depth += DEPTH_STEP[css[index] ?? ''] ?? 0;
    if (depth === 0) end = index;
  }
  assert.ok(end > open, `${head}: the block is not closed`);
  return css.slice(open + 1, end);
};

/** Lines of the phone view in the order in which a learner reads them. */
const readingOrder = (html: string): string[] => {
  const list = /<[ou]l class="course-figure__flow"[^]*?<\/[ou]l>/u.exec(addFigureFlows(html))?.[0];
  assert.ok(list, 'the diagram has a phone view');
  return withoutTags(list.replaceAll('<wbr>', ''), '\n').split(/\n\s*/u).filter(Boolean);
};
const figureWith = (
  steps: readonly { figure?: { html: string } | null | undefined }[],
  id: string,
): string => steps.find(({ figure }) => figure?.html.includes(`"${id}`))?.figure?.html ?? '';
/** The lines stand one after another, with nothing between them. */
const assertTogether = (lines: readonly string[], expected: readonly string[]): void => {
  const at = lines.indexOf(expected[0] ?? '');
  assert.deepEqual(lines.slice(at, at + expected.length), expected, lines.join(' | '));
};

await test('each answer about the architect stands beside its question', () => {
  const lines = readingOrder(approval.figure?.html ?? '');
  assertTogether(lines, [
    'Analyst and tech lead disagree?',
    'Is there a dispute over the requirements or the solution?',
    'Yes',
    'The architect joins',
    'No',
    'One approval and two comments are enough',
  ]);
});

await test('the model reads Git, so Git and not Jira stands before it', () => {
  const lines = readingOrder(figureWith(roleSteps, 'rm-t'));
  assertTogether(lines, ['Rules for the model', 'reads files', 'and compares', 'Model']);
  assert.ok(lines.indexOf('Jira: due date and status') < lines.indexOf('Git · shared folder'));
});

await test('“click” names the files of the map and its arrow ends at the edge of the hint', () => {
  const html = figureWith(mapSteps, 'r4map-t');
  assertTogether(readingOrder(html), ['shared product folder in Git', 'click', 'intents/']);
  const hint = /<rect x="500" y="(\d+)" width="\d+" height="(\d+)"/u.exec(html);
  const arrow = Number(/<path d="M400 (\d+)H500"/u.exec(html)?.[1]);
  assert.ok(hint && arrow > Number(hint[1]) && arrow < Number(hint[1]) + Number(hint[2]));
});

await test('the Git diagram says “checked” only after the repeated review', async () => {
  const page = await readFile('docs/pages/sdlc-development/guides/p2-git.html', 'utf8');
  const figure = /<figure class="[^"]*gitlab-workflow"[^]*?<\/figure>/u.exec(page)?.[0] ?? '';
  const lines = readingOrder(figure);
  assertTogether(lines, ['New Push', 'Re-review → Merge', 'Accepted into the target branch']);
  assertTogether(lines, ['Accepted into the target branch', 'Checked', 'Pull']);
});

await test('an amount in a diagram is never split between two lines', () => {
  for (const { steps } of [testing, architecture]) {
    const labels = steps.flatMap(({ figure }) => (figure ? readingOrder(figure.html) : []));
    const amounts = labels.filter((label) => /\d(?:\s|&nbsp;)0{3}/u.test(label));
    assert.equal(amounts.length, 2, amounts.join(' | '));
    for (const amount of amounts) assert.doesNotMatch(amount, /\d (?:\d{3}|₽)/u);
  }
});

await test('the reason of a version in the diagram is the message the learner types', () => {
  const hebrew = loadCatalog(ROOT, 'he', 'guides-p2-git');
  const actions = commitSteps.flatMap((step) => step.actions).join('\n');
  for (const reason of ['First version of intent', 'Add empty-result boundary']) {
    assert.ok(actions.includes(`git commit -m &quot;${reason}&quot;`), reason);
    assert.ok(readingOrder(figureWith(commitSteps, 'course0a-hist2-t')).includes(reason), reason);
    assert.equal(hebrew[reason], reason, 'the command is in English on the Hebrew page too');
  }
});

await test('an arrow of a Hebrew team diagram points to the left', () => {
  const hebrew = loadCatalog(ROOT, 'he', 'guides-s4-team');
  // Between two Latin names the arrow and its sides turn over: a mark or a Hebrew word must follow it.
  assert.match(
    hebrew['tasks.md → main of the requirements fork'] ?? '',
    /^tasks\.md \u200f?←(?:\u200f| \p{Script=Hebrew}+) main /u,
  );
});

await test('hidden steps take no room where a diagram is a list, and the dots of a row stand level', async () => {
  const css = await readFile(STYLES, 'utf8');
  for (const range of ['@media (width < 1024px)', '@container (width < 760px)']) {
    const block = blockOf(css, range);
    assert.match(block, /\.course-figure__viewport:has\(/u, `${range}: the diagram is a list`);
    assert.match(
      block,
      /\[data-figure-stepper\] > \.course-figure__panel\[hidden\] \{\s*display: none !important;/u,
      range,
    );
  }
  assert.match(css, /\.course-figure__stages li \{[^}]*\bmargin: 0;/u);
});
