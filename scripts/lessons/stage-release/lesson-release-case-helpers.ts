import assert from 'node:assert/strict';

import type { GuideShape } from '../lesson-contract-common.ts';

type Step = GuideShape['steps'][number];
type Block = NonNullable<Step['example']>;

/** The one learning step of the lesson; the contract checks the frame before any sabotage runs. */
export const step = (guide: GuideShape): Step => {
  const [first] = guide.steps;
  assert.ok(first, 'the lesson has its one learning step');
  return first;
};

const exampleBlock = (guide: GuideShape): Block => {
  const { example } = step(guide);
  assert.ok(example, 'the step carries the worked example');
  return example;
};

/** The ready template block of the step, with its label. */
export const templateBlock = (guide: GuideShape): Block => {
  const [first] = step(guide).examples ?? [];
  assert.ok(first, 'the step carries the ready template');
  return first;
};

const example = (guide: GuideShape): string => exampleBlock(guide).content;

const setExample = (guide: GuideShape, content: string): void => {
  exampleBlock(guide).content = content;
};

export const replaceExample = (guide: GuideShape, from: string | RegExp, to = ''): void => {
  setExample(guide, example(guide).replace(from, to));
};

export const template = (guide: GuideShape): string => templateBlock(guide).content;

export const setTemplate = (guide: GuideShape, content: string): void => {
  templateBlock(guide).content = content;
};

export const replaceTemplate = (guide: GuideShape, from: string | RegExp, to = ''): void => {
  setTemplate(guide, template(guide).replace(from, to));
};

/** The lesson roles of the guide; the contract checks the frame before any sabotage runs. */
export const rolesOf = (guide: GuideShape): string[] => {
  const { roles } = guide;
  assert.ok(roles, 'the lesson names its roles');
  return roles;
};

const workedAnswerOf = (guide: GuideShape): string => {
  const { checkAnswer } = guide;
  assert.ok(checkAnswer, 'the lesson has a worked answer to sabotage');
  return checkAnswer;
};

/** A mutator that replaces the first match of `from` in the worked answer, or removes it. */
export const editAnswerText =
  (from: string, to = '') =>
  (guide: GuideShape): void => {
    Object.assign(guide, { checkAnswer: workedAnswerOf(guide).replace(from, to) });
  };

/** A mutator that rewrites the whole worked answer with an arbitrary edit of its text. */
export const editAnswer =
  (edit: (answer: string) => string) =>
  (guide: GuideShape): void => {
    Object.assign(guide, { checkAnswer: edit(workedAnswerOf(guide)) });
  };

/**
 * A mutator that rewrites one action of the step: the first match of `from` becomes `to`, or is
 * removed when `to` is absent. `index` is the zero-based position; case titles number actions from one.
 */
export const replaceInAction =
  (index: number) =>
  (guide: GuideShape, from: string | RegExp, to = ''): void => {
    const { actions } = step(guide);
    const action = actions[index];
    assert.ok(action, `the step has an action at index ${index}`);
    actions[index] = action.replace(from, to);
  };
