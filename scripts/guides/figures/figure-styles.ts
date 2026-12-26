import assert from 'node:assert/strict';

import { format, type Plugin } from 'prettier';
import { parsers } from 'prettier/plugins/postcss';

/** The parts of Prettier's CSS tree that identify a rule and its direct declarations. */
interface CssNode {
  readonly type: string;
  readonly name?: string;
  readonly raws: { readonly params?: string; readonly selector?: string };
  readonly nodes?: readonly CssNode[];
}

interface FigureStyles {
  readonly base: string;
  readonly blocks: readonly { head: string; rules: string }[];
}

/** Layers group rules without adding a condition. Leave each conditional subtree intact. */
const inLayers = (node: CssNode): readonly CssNode[] =>
  node.nodes?.flatMap((child) =>
    child.type === 'css-atrule' && child.name === 'layer' ? inLayers(child) : [child],
  ) ?? [];

const rulesOf = (css: string, nodes: readonly CssNode[]): string =>
  nodes
    .filter((node) => node.type === 'css-rule')
    .map((rule) => {
      assert.ok(rule.raws.selector && rule.nodes, 'each style rule has a selector and a body');
      const declarations = rule.nodes
        .filter((node) => node.type === 'css-decl')
        .map((node) => css.slice(parsers.css.locStart(node), parsers.css.locEnd(node)));
      return `${rule.raws.selector} { ${declarations.join(' ')} }`;
    })
    .join('\n');

/** Use the installed CSS parser. Comments and strings containing braces never open a block. */
export const figureStyles = async (source: string): Promise<FigureStyles> => {
  // The parser reports offsets after Prettier normalises line endings.
  const css = source.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  let sheet: CssNode | undefined;
  const plugin: Plugin<CssNode> = {
    parsers: { css: { ...parsers.css, astFormat: 'figures' } },
    printers: {
      figures: {
        print: ({ node }) => {
          sheet = node;
          return '';
        },
      },
    },
  };
  await format(css, { parser: 'css', plugins: [plugin] });
  assert.ok(sheet, 'the CSS parser returned a style sheet');
  const nodes = inLayers(sheet);
  const blocks = nodes
    .filter((node) => node.type === 'css-atrule' && node.nodes)
    .map((node) => {
      assert.ok(node.name, 'each at-rule has a name');
      return {
        head: `@${node.name} ${node.raws.params ?? ''}`,
        rules: rulesOf(css, inLayers(node)),
      };
    });
  return { base: rulesOf(css, nodes), blocks };
};
