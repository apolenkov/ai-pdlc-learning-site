import ts from 'typescript';

import { normalizeTranslationText } from '../core.ts';
import { placeTranslation } from '../html.ts';
import type { PhraseLookup } from '../phrases.ts';
import { rewriteTextRuns, type TextRun } from '../text-runs.ts';

/*
 * A template literal is read as one text with its expressions as placeholders, so a catalog can move
 * them: `Step ${number}` has the key `Step {0}`. Private-use characters cannot meet page text.
 */
const OPEN = '\uE000';
const CLOSE = '\uE001';
const PLACEHOLDER = /\uE000(\d+)\uE001/gu;
const placeholder = (index: number): string => `${OPEN}${index}${CLOSE}`;
/** Markup, as opposed to a placeholder such as `<name>` in a prompt or a document template. */
const MARKUP = new RegExp(
  [
    '<!--',
    '</[a-z][a-z\\d]*>',
    '<[a-z][\\w-]*\\s+[\\w:-]+=["\'\uE000]',
    '<(?:br|code|dd|details|div|dl|dt|em|figure|g|h[1-6]|li|ol|p|pre|section|span|strong|summary|table|tbody|td|th|thead|tr|ul|wbr)/?>',
    '&(?:[a-z]+|#\\d+|#x[\\da-f]+);',
  ].join('|'),
  'iu',
);

/** Outside the lesson texts, a string that is one lowercase word is a value for the code: an event, a class, a key. */
const CODE_WORD = /^[a-z][\w-]*$/u;

export type RewriteRun = (run: TextRun, markup: boolean) => string | undefined;

/** Text of a script run as a catalog writes it. */
const catalogText = (source: string): string => source.replace(PLACEHOLDER, '{$1}');

const place = (run: TextRun, found: string, markup: boolean): string => {
  const text = found.replace(/\{(\d+)\}/gu, (_whole, index: string) => placeholder(Number(index)));
  if (markup && run.kind !== 'attribute') return placeTranslation(run, text);
  // An attribute can start or end with a space next to a placeholder.
  const leading = /^\s*/u.exec(run.source)?.[0] ?? '';
  const trailing = /\s*$/u.exec(run.source)?.[0] ?? '';
  return leading + (markup ? placeTranslation(run, text) : text) + trailing;
};

/**
 * Translate a run as a whole, or the texts between its placeholders when the whole has no entry.
 * Code stays as it is unless the catalog names it: a commit message, a placeholder, a comment.
 */
export const translateScriptRun =
  (lookup: PhraseLookup, has: (phrase: string) => boolean, code: PhraseLookup): RewriteRun =>
  (run, markup) => {
    const phrase = normalizeTranslationText(catalogText(run.source));
    if (run.kind === 'code') {
      const found = code(phrase);
      if (found === undefined) return undefined;
      const placed = place(run, found, markup);
      return run.source.includes('&quot;') ? placed.replaceAll('"', '&quot;') : placed;
    }
    const words = run.source.replace(PLACEHOLDER, '').replace(/&[#\w]+;/gu, '');
    if (!/\p{L}/u.test(words) && !has(phrase)) return undefined;
    if (!run.source.includes(OPEN) || has(phrase)) {
      const found = lookup(catalogText(run.source));
      return found === undefined ? undefined : place(run, found, markup);
    }
    return run.source
      .split(/(\uE000\d+\uE001)/u)
      .map((part) => {
        const found = part.startsWith(OPEN) || !part.trim() ? undefined : lookup(part);
        return found === undefined ? part : place({ ...run, source: part }, found, markup);
      })
      .join('');
  };

const rewriteText = (text: string, rewrite: RewriteRun, lesson: boolean): string => {
  const markup = MARKUP.test(text);
  if (markup) return rewriteTextRuns(text, (run) => rewrite(run, true));
  if (!text.trim() || (!lesson && CODE_WORD.test(text))) return text;
  const run = { kind: 'text', source: text, svgText: false, beforeCode: false } as const;
  return rewrite(run, false) ?? text;
};

const quoted = (text: string, quote: string): string =>
  quote +
  JSON.stringify(text).slice(1, -1).replaceAll('\\"', '"').replaceAll(quote, `\\${quote}`) +
  quote;

const templateText = (text: string): string =>
  text.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${');

const isTranslatable = (
  node: ts.Node,
): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral => {
  if (!ts.isStringLiteralLike(node)) return false;
  const { parent } = node;
  return !(
    ts.isImportDeclaration(parent) ||
    ts.isExportDeclaration(parent) ||
    ts.isLiteralTypeNode(parent) ||
    ts.isImportAttribute(parent) ||
    ts.isTaggedTemplateExpression(parent) ||
    (ts.isPropertyAssignment(parent) &&
      parent.name === node &&
      node.getSourceFile().fileName.endsWith('.json'))
  );
};

/** Rewrite the text of every string in a TypeScript, JavaScript or JSON source; the code around it stays. */
export const rewriteScriptText = (source: string, path: string, rewrite: RewriteRun): string => {
  const kind = path.endsWith('.json')
    ? ts.ScriptKind.JSON
    : path.endsWith('.js')
      ? ts.ScriptKind.JS
      : ts.ScriptKind.TS;
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind);
  const lesson = path.includes('/guides/content/');
  const print = (node: ts.Node): string => {
    if (isTranslatable(node)) {
      const text = rewriteText(node.text, rewrite, lesson);
      if (text === node.text) return node.getText(file);
      const mark = node.getText(file)[0]!;
      return mark === '`' ? `\`${templateText(text)}\`` : quoted(text, mark);
    }
    if (ts.isTemplateExpression(node) && !ts.isTaggedTemplateExpression(node.parent))
      return printTemplate(node);
    return printChildren(node, node.getStart(file), node.getEnd());
  };
  const printTemplate = (node: ts.TemplateExpression): string => {
    const text = node.templateSpans.reduce(
      (all, span, index) => all + placeholder(index) + span.literal.text,
      node.head.text,
    );
    const next = rewriteText(text, rewrite, lesson);
    const expressions = node.templateSpans.map((span) => {
      const gapStart = span.expression.getFullStart();
      const gapEnd = span.literal.getStart(file);
      return (
        source.slice(gapStart, span.expression.getStart(file)) +
        print(span.expression) +
        source.slice(span.expression.getEnd(), gapEnd)
      );
    });
    if (next === text) {
      const parts = node.templateSpans.map(
        (span, index) => expressions[index]! + span.literal.getText(file),
      );
      return node.head.getText(file) + parts.join('');
    }
    const body = templateText(next).replace(
      PLACEHOLDER,
      (_whole, index: string) => `\${${expressions[Number(index)]!}}`,
    );
    return `\`${body}\``;
  };
  const printChildren = (node: ts.Node, start: number, end: number): string => {
    let output = '';
    let at = start;
    node.forEachChild((child) => {
      const from = child.getStart(file);
      // JSDoc nodes and missing tokens have no text of their own here.
      if (from < at) return;
      output += source.slice(at, from) + print(child);
      at = child.getEnd();
    });
    return output + source.slice(at, end);
  };
  return printChildren(file, 0, source.length);
};
