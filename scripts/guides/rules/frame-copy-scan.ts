import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

/**
 * Frame-text scanner for films, for the terminology guard (reviewer P7-R2, item 2): 1) a lone
 * "manager" in string literals of `video/<film>/film/compositions/*.html` and in
 * `film/briefs/*.md` — a role without a person's name is forbidden (exceptions below); 2) "marks"
 * in the approval sense in VTT and in composition string literals — forbidden; only task
 * checkmarks are allowed ("task marks", "mark without proof", etc.). The gate moved from the
 * integration script into the repo so the check lives with the code.
 */

const root = resolve(import.meta.dirname, '../../..');
const videoRoot = resolve(root, 'video');
const CONTEXT_BEFORE = 80;
const CONTEXT_AFTER = 100;

export type FrameProblem = Readonly<{ file: string; line: number; message: string }>;

/** 1-based line number from an offset in the text. */
const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;

const skipLineComment = (html: string, i: number): number => {
  const nl = html.indexOf('\n', i);
  return nl === -1 ? html.length : nl + 1;
};

const skipBlockComment = (html: string, i: number): number => {
  const end = html.indexOf('*/', i + 2);
  return end === -1 ? html.length : end + 2;
};

const commentEndAt = (html: string, i: number): number | undefined => {
  if (html.startsWith('//', i)) return skipLineComment(html, i);
  if (html.startsWith('/*', i)) return skipBlockComment(html, i);
  return undefined;
};

interface LiteralScan {
  readonly text: string;
  readonly next: number;
}
interface LiteralStep {
  readonly text: string;
  readonly advance: number;
  readonly ended: boolean;
}

const literalStep = (html: string, j: number, quote: string): LiteralStep => {
  if (j >= html.length) return { text: '', advance: 0, ended: true };
  const char = html[j] ?? '';
  if (char === quote) return { text: '', advance: 0, ended: true };
  if (char === '\\') return { text: html[j + 1] ?? '', advance: 2, ended: false };
  return { text: char, advance: 1, ended: false };
};

const readLiteral = (html: string, start: number, quote: string): LiteralScan => {
  let j = start + 1;
  let buf = '';
  let ended = false;
  while (!ended) {
    const step = literalStep(html, j, quote);
    buf += step.text;
    j += step.advance;
    ended = step.ended;
  }
  return { text: buf, next: j + 1 };
};

const QUOTES = new Set(['"', "'", '`']);

/** String literals of an HTML composition without comments: "what is visible in frame". */
const compositionLiterals = (html: string): readonly { text: string; line: number }[] => {
  const out: { text: string; line: number }[] = [];
  let i = 0;
  while (i < html.length) {
    const commentEnd = commentEndAt(html, i);
    if (commentEnd !== undefined) {
      i = commentEnd;
    } else if (!QUOTES.has(html[i] ?? '')) {
      i += 1;
    } else {
      const scan = readLiteral(html, i, html[i] ?? '');
      out.push({ text: scan.text, line: lineAt(html, i) });
      i = scan.next;
    }
  }
  return out;
};

const sortedFiles = async (dir: string, extension: string): Promise<string[]> => {
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((name) => name.endsWith(extension)).sort();
};

/** Directories of all films with frames (including landing-*): video/<dir>/film. */
const filmDirs = async (): Promise<string[]> =>
  (await readdir(videoRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && existsSync(join(videoRoot, entry.name, 'film')))
    .map((entry) => entry.name)
    .sort();

/** Exceptions to a lone "manager": enabling-team role, "batch manager", a person's name nearby. */
const managerExceptions: readonly RegExp[] = [
  /Менеджер внедрения/iu,
  /пакетн[а-яё]*\s+менеджер/iu,
  /[А-ЯЁ][а-яё]{2,}(?:\s+[А-ЯЁ][а-яё]{2,})?\s*[—-]\s*менеджер/iu,
  /[А-ЯЁ][а-яё]{2,}(?:ой|ов|ев|ин|ын|ине|ину)\s*,?\s*менеджер/iu,
];

/** A lone "manager" is a violation if it is a role without a person's name. */
export const singleManagerProblems = (file: string, text: string): FrameProblem[] => {
  const problems: FrameProblem[] = [];
  for (const match of text.matchAll(/менеджер[а-яё]*/giu)) {
    const from = Math.max(0, match.index - CONTEXT_BEFORE);
    const window = text.slice(from, match.index + CONTEXT_AFTER).replaceAll(/\s+/gu, ' ');
    if (!managerExceptions.some((re) => re.test(window)))
      problems.push({
        file,
        line: lineAt(text, match.index),
        message: `роль «${match[0]}» без имени человека: «${window.trim()}»`,
      });
  }
  return problems;
};

/** Task checkmarks are the only thing allowed with the stem "mark". */
const markingExceptions: readonly RegExp[] = [
  /Задачу отмечают только после проверки/iu,
  /Задачи[^]{0,160}отметила модель/iu,
  /отметки задач/iu,
  /отметка без доказательства/iu,
  /отметка не ставится/iu,
];

const isMarkingAllowed = (video: string, window: string): boolean =>
  markingExceptions.some((re) => re.test(window)) ||
  (video === 'block-delivery' && /отмечают/iu.test(window));

/** "Marks" in the approval sense is a violation; only task checkmarks are allowed. */
export const markingProblems = (file: string, video: string, text: string): FrameProblem[] => {
  const problems: FrameProblem[] = [];
  for (const match of text.matchAll(/отмет|отмеч/giu)) {
    const from = Math.max(0, match.index - CONTEXT_BEFORE);
    const window = text.slice(from, match.index + CONTEXT_AFTER).replaceAll(/\s+/gu, ' ');
    if (!isMarkingAllowed(video, window))
      problems.push({
        file,
        line: lineAt(text, match.index),
        message: `«${match[0]}» в смысле одобрения: «${window.trim()}»`,
      });
  }
  return problems;
};

const compositionManagerProblems = async (dir: string): Promise<FrameProblem[]> => {
  const problems: FrameProblem[] = [];
  const compDir = join(videoRoot, dir, 'film', 'compositions');
  for (const name of await sortedFiles(compDir, '.html')) {
    const html = await readFile(join(compDir, name), 'utf8');
    for (const literal of compositionLiterals(html))
      problems.push(
        ...singleManagerProblems(`video/${dir}/film/compositions/${name}`, literal.text),
      );
  }
  return problems;
};

const briefManagerProblems = async (dir: string): Promise<FrameProblem[]> => {
  const problems: FrameProblem[] = [];
  const briefsDir = join(videoRoot, dir, 'film', 'briefs');
  for (const name of await sortedFiles(briefsDir, '.md')) {
    const md = await readFile(join(briefsDir, name), 'utf8');
    problems.push(...singleManagerProblems(`video/${dir}/film/briefs/${name}`, md));
  }
  return problems;
};

/** Frames and briefs of all films: "manager" is allowed only next to a person's name. */
export const frameManagerProblems = async (): Promise<FrameProblem[]> => {
  const problems: FrameProblem[] = [];
  for (const dir of await filmDirs()) {
    problems.push(...(await compositionManagerProblems(dir)));
    problems.push(...(await briefManagerProblems(dir)));
  }
  return problems;
};

const vttMarkingProblems = async (dir: string): Promise<FrameProblem[]> => {
  const problems: FrameProblem[] = [];
  const filmDir = join(videoRoot, dir);
  for (const name of await sortedFiles(filmDir, '.vtt')) {
    const vtt = await readFile(join(filmDir, name), 'utf8');
    problems.push(...markingProblems(`video/${dir}/${name}`, dir, vtt));
  }
  return problems;
};

const compositionMarkingProblems = async (dir: string): Promise<FrameProblem[]> => {
  const problems: FrameProblem[] = [];
  const compDir = join(videoRoot, dir, 'film', 'compositions');
  for (const name of await sortedFiles(compDir, '.html')) {
    const html = await readFile(join(compDir, name), 'utf8');
    for (const literal of compositionLiterals(html))
      problems.push(
        ...markingProblems(`video/${dir}/film/compositions/${name}`, dir, literal.text),
      );
  }
  return problems;
};

/** VTT and frame string literals: "marks" in the approval sense are forbidden. */
export const frameMarkingProblems = async (): Promise<FrameProblem[]> => {
  const problems: FrameProblem[] = [];
  for (const dir of await filmDirs()) {
    problems.push(...(await vttMarkingProblems(dir)));
    problems.push(...(await compositionMarkingProblems(dir)));
  }
  return problems;
};
