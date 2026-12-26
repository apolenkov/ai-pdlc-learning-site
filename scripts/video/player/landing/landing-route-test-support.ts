/**
 * Reading the callout fade of the landing-route film from the live code of W.call in
 * video/landing-route/film/kit/pagewin.js. The tests live in scripts/video/player/landing/landing-route-film.test.ts;
 * the coverage config skips *-test-support.ts.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import ts from 'typescript';

interface Chapter {
  n: number;
  title: string;
  start: number;
  end: number;
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const num = (record: Record<string, unknown>, key: string): number => {
  const value = record[key];
  assert.equal(typeof value, 'number', `поле ${key} — число`);
  return Number(value);
};

export const parseList = (raw: string): Record<string, unknown>[] => {
  const parsed: unknown = JSON.parse(raw);
  assert.ok(Array.isArray(parsed));
  return parsed.filter(isRecord);
};

/** Second fraction digits kept by the film clocks (milliseconds). */
const SECOND_DIGITS = 3;
const SECONDS_IN_MINUTE = 60;
const SECONDS_IN_HOUR = 3600;

export const r3 = (value: number): number => Number(value.toFixed(SECOND_DIGITS));

export const seconds = (value: string): number => {
  const [h, m, s] = value.split(':');
  return r3(Number(h) * SECONDS_IN_HOUR + Number(m) * SECONDS_IN_MINUTE + Number(s));
};

export const vttBlocks = (raw: string): string[][] =>
  raw
    .split(/\n\n+/)
    .map((block) => block.trim().split('\n'))
    .filter((lines) => lines[1]?.includes('-->'));

export const startOf = (lines: string[]): number =>
  seconds((lines[1] ?? '').split(' --> ')[0] ?? '');

/** Shared reader of a landing film directory: manifest, chapters, scenes and MEDIA.sha256 sums. */
interface FilmFixture {
  read: (name: string) => string;
  readJson: (name: string) => Record<string, unknown>;
  chapters: Chapter[];
  durations: number[];
  total: number;
  mediaSums: () => Map<string, string>;
}

export const readFilmFixture = (dir: string, base: string): FilmFixture => {
  const read = (name: string): string => readFileSync(resolve(dir, name), 'utf8');
  const readJson = (name: string): Record<string, unknown> => {
    const parsed: unknown = JSON.parse(read(name));
    assert.ok(isRecord(parsed), `${name}: ожидался объект`);
    return parsed;
  };
  const chapters: Chapter[] = parseList(read(`${base}.chapters.json`)).map((c) => ({
    n: num(c, 'n'),
    title: String(c.title),
    start: num(c, 'start'),
    end: num(c, 'end'),
  }));
  const durations = parseList(read('film/scenes.json')).map((scene) => num(scene, 'duration'));
  const total = r3(durations.reduce((sum, value) => sum + value, 0));
  const mediaSums = (): Map<string, string> =>
    new Map(
      read('MEDIA.sha256')
        .trim()
        .split('\n')
        .map((line) => line.trim().split(/\s+/u))
        .map(([sum, ...file]) => [file.join(' '), sum ?? ''] as const),
    );
  return { read, readJson, chapters, durations, total, mediaSums };
};

const spaced = (text: string): string => text.replace(/\s+/gu, '');
const walkNodes = (node: ts.Node, visit: (node: ts.Node) => void): void => {
  visit(node);
  ts.forEachChild(node, (child) => {
    walkNodes(child, visit);
  });
};

// The call is a standalone statement in the then branch of if (o2.until != null): the then itself or a statement of its
// block does not count, while the if itself is a top-level statement in the body of W.call. Thus `false && tl.to(…)`, a nested
// `if (false)`, an else branch, and an `if (false) { … }` wrapper or a function wrapper do not count.
const guarded = (call: ts.CallExpression, body: ts.Node): boolean => {
  const stmt = call.parent;
  if (!ts.isExpressionStatement(stmt)) return false;
  const then = ts.isBlock(stmt.parent) ? stmt.parent : stmt;
  const guard = then.parent;
  return (
    ts.isIfStatement(guard) &&
    guard.parent === body &&
    guard.thenStatement === then &&
    spaced(guard.expression.getText()) === 'o2.until!=null'
  );
};

/** tl.to(e, { … }, o2.until): the subject, the parameters and the position. */
const TO_ARGUMENT_COUNT = 3;

// The effective fade-out: tl.to(e, { … }, o2.until) as a standalone statement in the then branch
// of if (o2.until != null). Return the params object literal, otherwise undefined.
const fadeLitOf = (
  call: ts.CallExpression,
  body: ts.Node,
): ts.ObjectLiteralExpression | undefined => {
  const args = call.arguments;
  const vars = args[1];
  if (
    args.length !== TO_ARGUMENT_COUNT ||
    args[0]?.getText() !== 'e' ||
    args[2]?.getText() !== 'o2.until' ||
    vars === undefined ||
    !ts.isObjectLiteralExpression(vars)
  )
    return undefined;
  return guarded(call, body) ? vars : undefined;
};

// The function body comes from the only assignment W.call = … in the file.
const wCallBody = (root: ts.Node): ts.Node => {
  const assigns: ts.BinaryExpression[] = [];
  walkNodes(root, (node) => {
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      node.left.getText() === 'W.call'
    )
      assigns.push(node);
  });
  assert.equal(assigns.length, 1, 'pagewin.js: ожидалось ровно одно присваивание W.call');
  const right = assigns[0]?.right;
  const body =
    right !== undefined && (ts.isArrowFunction(right) || ts.isFunctionExpression(right))
      ? right.body
      : undefined;
  assert.ok(body !== undefined, 'pagewin.js: W.call присваивается не функция');
  return body;
};

const NO_FADE = 'pagewin.js: в W.call не найдено исчезновение выноски по until';
// Properties that neither shift nor stretch the fade-out; delay, repeat and the like do not count.
const FADE_KEYS = new Set(['autoAlpha', 'duration', 'ease']);

// Numeric literal duration in the fade-out params; no loopholes left.
/** The fade-out params hold only plain `name: value` properties from the known set, with no spread. */
const assertFadeParams = (vars: ts.ObjectLiteralExpression): void => {
  assert.ok(
    !vars.properties.some((p) => ts.isSpreadAssignment(p)),
    'pagewin.js: в параметрах исчезновения W.call есть spread',
  );
  assert.ok(
    vars.properties.every(
      (p) =>
        (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) &&
        ts.isIdentifier(p.name),
    ),
    'pagewin.js: в параметрах исчезновения W.call не только свойства вида имя: значение',
  );
  const extra = vars.properties
    .map((p) => (p.name !== undefined && ts.isIdentifier(p.name) ? p.name.text : '?'))
    .filter((name) => !FADE_KEYS.has(name));
  assert.equal(
    extra.length,
    0,
    `pagewin.js: в параметрах исчезновения W.call лишние свойства: ${extra.join(', ')}`,
  );
};

/** The one `duration` property of the fade-out params. */
const durationPropertyOf = (
  vars: ts.ObjectLiteralExpression,
): ts.PropertyAssignment | ts.ShorthandPropertyAssignment => {
  const durations = vars.properties.filter(
    (p): p is ts.PropertyAssignment | ts.ShorthandPropertyAssignment =>
      (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) &&
      ts.isIdentifier(p.name) &&
      p.name.text === 'duration',
  );
  assert.equal(
    durations.length,
    1,
    'pagewin.js: в параметрах исчезновения W.call не одно свойство duration',
  );
  const [prop] = durations;
  assert.ok(
    prop !== undefined,
    'pagewin.js: в параметрах исчезновения W.call не одно свойство duration',
  );
  return prop;
};

const durationLiteralOf = (vars: ts.ObjectLiteralExpression): ts.NumericLiteral => {
  assertFadeParams(vars);
  const prop = durationPropertyOf(vars);
  const literal =
    ts.isPropertyAssignment(prop) && ts.isNumericLiteral(prop.initializer)
      ? prop.initializer
      : undefined;
  assert.ok(
    literal !== undefined,
    'pagewin.js: duration исчезновения в W.call — не числовой литерал',
  );
  return literal;
};

// tl, including in parentheses: (tl), ((tl)).
const isTl = (node: ts.Expression): boolean =>
  ts.isParenthesizedExpression(node)
    ? isTl(node.expression)
    : ts.isIdentifier(node) && node.text === 'tl';

const landingSource = (source: string): ts.SourceFile =>
  ts.createSourceFile('pagewin.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

// Count every access to tl.to and every .to call on any receiver: the chain
// tl.fromTo(…).to(…), the alias t.to(…) and tl.to.call(…) are also a second fade-out.
const toAccessesOf = (body: ts.Node): ts.Node[] => {
  const found = new Set<ts.Node>();
  walkNodes(body, (node) => {
    if (isTlTo(node)) found.add(node);
    if (ts.isCallExpression(node)) {
      const callee = unparen(node.expression);
      if (isToMember(callee)) found.add(callee);
    }
  });
  return [...found];
};

// Fade-out duration from the active W.call code: the only tl.to access in the body,
// a standalone statement in the then branch of if (o2.until != null); the params contain only autoAlpha, duration,
// ease and a numeric literal duration in the params.
export const fadeDurationOf = (source: string): number => {
  const body = wCallBody(landingSource(source));
  const refs = toAccessesOf(body);
  assert.ok(refs.length > 0, NO_FADE);
  assert.equal(refs.length, 1, 'pagewin.js: в W.call больше одного вызова .to');
  const ref = refs[0];
  const call = ref?.parent;
  assert.ok(
    ref !== undefined &&
      isTlTo(ref) &&
      call !== undefined &&
      ts.isCallExpression(call) &&
      call.expression === ref,
    NO_FADE,
  );
  const vars = fadeLitOf(call, body);
  assert.ok(vars !== undefined, NO_FADE);
  return Number(durationLiteralOf(vars).text);
};

// Member access to to: x.to, x?.to, x['to'], with whitespace and line breaks.
const isToMember = (
  node: ts.Node,
): node is ts.PropertyAccessExpression | ts.ElementAccessExpression =>
  (ts.isPropertyAccessExpression(node) && node.name.text === 'to') ||
  (ts.isElementAccessExpression(node) &&
    ts.isStringLiteralLike(node.argumentExpression) &&
    node.argumentExpression.text === 'to');

const unparen = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) ? unparen(node.expression) : node;

// Access to tl.to in any spelling: tl.to, (tl).to, tl?.to, tl['to'], with whitespace and line breaks.
const isTlTo = (node: ts.Node): boolean => {
  if (ts.isPropertyAccessExpression(node)) return isTl(node.expression) && node.name.text === 'to';
  if (ts.isElementAccessExpression(node))
    return (
      isTl(node.expression) &&
      ts.isStringLiteralLike(node.argumentExpression) &&
      node.argumentExpression.text === 'to'
    );
  return false;
};
