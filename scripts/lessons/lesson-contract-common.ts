import assert from 'node:assert/strict';

import type { LearnerCheck } from '../learner-guide-types.ts';

/** Shape shared by the stage lessons: one learning step with a worked example and a ready template. */
export interface GuideShape {
  summary: string;
  output: string;
  check: LearnerCheck[];
  checkAnswer?: string;
  roles?: string[];
  steps: {
    example?: { content: string; label: string };
    examples?: { content: string; label: string }[];
    actions: string[];
    links?: [string, string, string?][];
  }[];
}

export const replaceCheckText = (
  guide: GuideShape,
  index: number,
  replace: (text: string) => string,
): void => {
  const item = guide.check[index]!;
  guide.check[index] = { ...item, text: replace(item.text) };
};

/** Body of a Markdown section `## title` up to the next section or ADR heading. */
export const section = (content: string, title: string): string => {
  const marker = `## ${title}\n`;
  const start = content.indexOf(marker);
  assert.ok(start >= 0, `section ${title} is present`);
  const bodyStart = start + marker.length;
  const nextSection = content.indexOf('\n## ', bodyStart);
  const nextAdr = content.indexOf('\n### ', bodyStart);
  const ends = [nextSection, nextAdr].filter((index) => index >= 0);
  return content.slice(bodyStart, ends.length ? Math.min(...ends) : content.length);
};

const decodeHtml = (value: string): string =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&');

/** Full, non-preview example and template blocks rendered in a guide page. */
export const fullPreBlocks = (html: string): string[] =>
  [
    ...html.matchAll(
      /<pre tabindex="0" data-i18n-pre="template"><code>([\s\S]*?)<\/code><\/pre>/gu,
    ),
  ].map((match) => decodeHtml(match[1]!));

/** Reader-visible prose: no SVG, code blocks, tags or entities. */
const visibleProse = (html: string): string =>
  html
    .replace(/<svg\b[\s\S]*?<\/svg>/giu, ' ')
    .replace(/<(script|style|pre|code)\b[^>]*>[\s\S]*?<\/\1>/giu, ' ')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/&[a-z]+;/giu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

const visibleWordCount = (html: string): number =>
  visibleProse(html).split(' ').filter(Boolean).length;

/** Shared five-part frame and reading budget of a stage lesson. */
export const assertLessonFrame = (
  guide: GuideShape,
  options: { resultFile: string; checkItems: number; maxWords?: number },
): void => {
  assert.ok(guide.summary.trim(), 'goal: summary is present');
  assert.ok(guide.output.includes(options.resultFile), 'result: concrete file name is named');
  assert.equal(guide.steps.length, 1, 'lesson has one route step and one learning step');
  const step = guide.steps[0]!;
  assert.ok(step.example, 'example: the worked example is present');
  assert.match(step.example.label, /Пример/u);
  assert.ok(step.examples?.length, 'task: the ready template is present');
  assert.ok(step.actions.length > 0, 'task: actions are present');
  assert.equal(guide.check.length, options.checkItems, 'self-check item count');
  assert.ok(guide.checkAnswer?.trim(), 'self-check: worked answer is present');
};

export const assertReadingBudget = (html: string, maxWords = 920): void => {
  const words = visibleWordCount(html);
  assert.ok(words <= maxWords, `visible prose is ${words} words, limit is ${maxWords}`);
  assert.ok(Math.ceil(words / 180) + 10 <= 45, 'reading and task fit within 45 minutes');
};

/** A closed disclosure with the worked answer, never open on load. */
export const assertClosedWorkedAnswer = (html: string, summary = 'Разобранный ответ'): void => {
  assert.match(
    html,
    new RegExp(
      `<details class="beginner-extra beginner-extra--secondary check-answer"><summary>${summary}</summary>`,
      'u',
    ),
  );
  assert.doesNotMatch(
    /check-answer[^>]*>/u.exec(html)?.[0] ?? '',
    /\sopen(?:\s|=|>)/u,
    'the worked answer starts closed',
  );
};

/** Translated full blocks keep the source line count and blank-line positions. */
export const assertPreBlockLineStructure = (
  sourceBlocks: readonly string[],
  translatedBlocks: readonly string[],
  locale: string,
): void => {
  assert.equal(translatedBlocks.length, sourceBlocks.length, `${locale}: both full blocks`);
  for (const [index, source] of sourceBlocks.entries()) {
    const translated = translatedBlocks[index]!;
    const sourceLines = source.split('\n');
    const lines = translated.split('\n');
    assert.equal(lines.length, sourceLines.length, `${locale}: line count of block ${index}`);
    assert.deepEqual(
      lines.map((line) => line === ''),
      sourceLines.map((line) => line === ''),
      `${locale}: blank line positions of block ${index}`,
    );
  }
};

/** The single learning step and the example and template bodies of a stage lesson. */
export const lessonParts = (
  guide: GuideShape,
): {
  step: GuideShape['steps'][number];
  example: string;
  template: string;
} => {
  const step = guide.steps[0]!;
  return { step, example: step.example!.content, template: step.examples![0]!.content };
};

/** Links from the task to the requirement intent in HTML and Markdown, without the README fallback. */
export const assertIntentLinks = (
  text: string,
  messages: { html?: string; markdown?: string } = {},
): void => {
  assert.match(
    text,
    /examples\/credit-calculator-intents\/intent-2-credit-limit\.html/u,
    messages.html ?? 'the requirement intent page is linked',
  );
  assert.match(
    text,
    /examples\/credit-calculator-intents\/intent-2-credit-limit\.md/u,
    messages.markdown ?? 'direct markdown',
  );
  assert.doesNotMatch(text, /credit-calculator-intents\/README\.(?:html|md)/u);
};
