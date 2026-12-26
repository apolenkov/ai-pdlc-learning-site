// Course menu data for the film renderer (render-course-film.ts): the menu files with Russian
// text, the frozen map rebuilt from them, and the rule that replaces step codes with words.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type * as routeLabels from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { importRussianEdition } from '../../i18n/edition/hooks.ts';
import { localizedSource } from '../../i18n/edition/source.ts';

export const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export const parse = <T>(text: string, valid: (value: unknown) => value is T): T => {
  const value: unknown = JSON.parse(text);
  if (!valid(value)) throw new Error('Invalid JSON input shape');
  return value;
};
export const save = (path: string, data: unknown): void => {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
};

export interface Step {
  id: string;
  code: string;
  number: string;
  group: string;
  title: string;
  branchOf: string | null;
}
interface Extra {
  id: string;
  code: string;
  after: string;
  title: string;
  short?: string;
}
export interface Names {
  extras: Extra[];
  groups: Record<string, string>;
  branches: { id: string; of: string }[];
}
const step = (value: unknown): value is Step =>
  record(value) &&
  ['id', 'code', 'number', 'group', 'title'].every((key) => typeof value[key] === 'string') &&
  (value.branchOf === null || typeof value.branchOf === 'string');
const extra = (value: unknown): value is Extra =>
  record(value) &&
  ['id', 'code', 'after', 'title'].every((key) => typeof value[key] === 'string') &&
  (value.short === undefined || typeof value.short === 'string');
const namesShape = (value: unknown): value is Names =>
  record(value) &&
  Array.isArray(value.extras) &&
  value.extras.every(extra) &&
  Array.isArray(value.branches) &&
  value.branches.every(
    (b: unknown) => record(b) && typeof b.id === 'string' && typeof b.of === 'string',
  ) &&
  record(value.groups) &&
  Object.values(value.groups).every((v) => typeof v === 'string');
const stepsShape = (value: unknown): value is Step[] => Array.isArray(value) && value.every(step);
const mapShape = (value: unknown): value is Record<string, unknown> & { here: string } =>
  record(value) && value.version === 2 && typeof value.here === 'string';

/** A course file with its Russian text: the films are Russian, the page sources are English. */
const SITE = 'docs/pages/sdlc-development';
const loadRussian = <T>(name: string, valid: (value: unknown) => value is T): T =>
  parse(
    localizedSource(
      join(import.meta.dirname, '../../..', SITE, name),
      readFileSync(join(process.cwd(), SITE, name), 'utf8'),
    ),
    valid,
  );
const { groupWord } = await importRussianEdition<typeof routeLabels>(
  new URL(`../../../${SITE}/guides/renderer/common.ts`, import.meta.url).href,
);
/** The two course menu files, as Russian text. */
export function loadCourseMenu(): { steps: Step[]; names: Names } {
  return {
    steps: loadRussian('guides/route-steps.json', stepsShape),
    names: loadRussian('course-names.json', namesShape),
  };
}

const stop = (s: Step) => ({
  id: s.id,
  num: s.number,
  code: s.number ? `Шаг ${s.number}` : groupWord(s.group),
  title: s.title,
  label: s.title,
  group: s.group,
});

/** Branch films hang off the step named in the menu. */
function mapBranches(steps: Step[], names: Names) {
  return steps
    .filter((s) => s.branchOf)
    .map((s) => {
      const parent = names.branches.find((b) => b.id === s.id)?.of;
      if (!steps.some((p) => p.id === parent)) throw new Error(`Unknown branch parent: ${s.id}`);
      return { ...stop(s), parent };
    });
}

/** A stop for an extra film and the label pair its source code gets in the text. */
export interface BuiltExtra {
  built: {
    id: string;
    num: string;
    code: string;
    title: string;
    label: string;
    group: string;
    parent: string;
    extra: boolean;
  };
  pair: { code: string; num: string };
}

/** An extra film continues the step the menu names, and shows on screen as that step with a plus. */
function buildExtras(steps: Step[], extras: Extra[]): BuiltExtra[] {
  return extras.map((entry) => {
    const parent = steps.find((p) => p.id === entry.after);
    if (!parent) throw new Error(`Unknown extra parent: ${entry.after}`);
    const num = parent.number ? `${parent.number}+` : '';
    const code = parent.number ? `Шаг ${parent.number}+` : 'Дополнение к подготовке';
    return {
      built: {
        id: entry.id,
        num,
        code,
        title: entry.title,
        label: entry.short ?? entry.title,
        group: parent.group,
        parent: parent.id,
        extra: true,
      },
      pair: { code: entry.code, num: num ? `шаг ${num} курса` : code.toLowerCase() },
    };
  });
}

/** Replace step codes with words in any text; longer codes win, and the code is never part of a path. */
export function labelReplacer(steps: Step[], extras: BuiltExtra[]): (text: string) => string {
  const mappings = [
    ...steps.map((s) => ({
      code: s.code,
      num: s.number ? `шаг ${s.number} курса` : `подготовка «${s.title}»`,
    })),
    ...extras.map(({ pair }) => pair),
  ].sort((a, b) => b.code.length - a.code.length);
  const codes = mappings.map(({ code }) => code.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join('|');
  const replacements = new Map(mappings.map(({ code, num }) => [code, num]));
  return (text: string) =>
    text.replace(
      new RegExp(`(?<![\\p{L}\\p{N}_./:#?=+-])(${codes})(?![\\p{L}\\p{N}_./:#?=+-])`, 'gu'),
      (code) => replacements.get(code) ?? code,
    );
}

/** Generated JSON carries the same labels in its text fields as the HTML does. */
const transform = (value: unknown, visible: (text: string) => string): unknown => {
  if (Array.isArray(value)) return value.map((item) => transform(item, visible));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        ['title', 'chapter', 'name', 'text', 'label'].includes(key) && typeof item === 'string'
          ? visible(item)
          : transform(item, visible),
      ]),
    );
  return value;
};

/** A generated file from the source: HTML outside tags and menu labels in JSON get replaced. */
export function rewriteGenerated(
  path: string,
  rel: string,
  visible: (text: string) => string,
): void {
  if ((rel.startsWith('compositions/') || rel === 'index.html') && path.endsWith('.html')) {
    writeFileSync(
      path,
      readFileSync(path, 'utf8')
        .split(/(<[^>]+>)/gu)
        .map((part, i) => (i % 2 ? part : visible(part)))
        .join(''),
    );
    return;
  }
  if (['scenes.json', 'meta.json'].includes(rel))
    save(
      path,
      transform(
        parse(readFileSync(path, 'utf8'), (value): value is unknown => value !== undefined),
        visible,
      ),
    );
}

/** Reads the frozen map out of the scene, writes the menu numbers back into it,
 * and hands back the label pairs its films carry. */
export function reloadedMap(
  html: string,
  steps: Step[],
  names: Names,
): { html: string; pairs: BuiltExtra[] } {
  const embedded = /const D = (\{[^\n]+\});/u.exec(html)?.[1];
  if (!embedded) throw new Error('Unrecognized frozen map DATA');
  const data = parse(embedded, mapShape);
  if (![...steps, ...names.extras].some((s) => s.id === data.here))
    throw new Error(`Unknown map step: ${data.here}`);
  const branches = mapBranches(steps, names);
  const built = buildExtras(steps, names.extras);
  const extras = built.map(({ built: row }) => row);
  Object.assign(data, {
    steps: steps.filter((s) => !s.branchOf).map(stop),
    branches: extras.some((s) => s.id === data.here) ? extras : branches,
    groups: names.groups,
    total: Math.max(...steps.map((s) => Number.parseInt(s.number, 10) || 0)),
  });
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return { html: html.replace(`const D = ${embedded};`, `const D = ${json};`), pairs: built };
}
