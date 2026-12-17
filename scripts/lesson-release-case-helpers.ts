import type { GuideShape } from './lesson-contract-common.ts';

export const step = (guide: GuideShape) => guide.steps[0]!;
export const example = (guide: GuideShape) => step(guide).example!.content;
export const setExample = (guide: GuideShape, content: string) => {
  step(guide).example!.content = content;
};
export const replaceExample = (guide: GuideShape, from: string | RegExp, to = '') =>
  setExample(guide, example(guide).replace(from, to));
export const template = (guide: GuideShape) => step(guide).examples![0]!.content;
export const setTemplate = (guide: GuideShape, content: string) => {
  step(guide).examples![0]!.content = content;
};
export const replaceTemplate = (guide: GuideShape, from: string | RegExp, to = '') =>
  setTemplate(guide, template(guide).replace(from, to));
export const action = (guide: GuideShape, index: number) => step(guide).actions[index]!;
export const replaceAction = (guide: GuideShape, index: number, from: string | RegExp, to = '') => {
  step(guide).actions[index] = action(guide, index).replace(from, to);
};
