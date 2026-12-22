import assert from 'node:assert/strict';

/** Body of the first `@media` block whose query matches `query`. */
export const mediaBlock = (css: string, query: RegExp): string => {
  for (const match of css.matchAll(/@media\s*(\([^{]+?)\s*\{/gu)) {
    if (!query.test(match[1]!)) continue;
    let depth = 1;
    let index = match.index + match[0].length;
    const start = index;
    while (index < css.length && depth > 0) {
      if (css[index] === '{') depth += 1;
      else if (css[index] === '}') depth -= 1;
      index += 1;
    }
    return css.slice(start, index - 1);
  }
  throw new Error(`no @media block for ${query}`);
};

/** Selector and body of the first rule matching `selector` inside a media block. */
export const rule = (block: string, selector: RegExp): { selector: string; body: string } => {
  const match = selector.exec(block);
  assert.ok(match, `no rule ${selector} in the media block`);
  const open = block.indexOf('{', match.index);
  const close = block.indexOf('}', open);
  return { selector: block.slice(match.index, open).trim(), body: block.slice(open + 1, close) };
};
