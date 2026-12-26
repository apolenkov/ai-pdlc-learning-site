// Unit tests for the page-side helpers of standards/layout-gaps.ts. The real collector runs in a
// browser (layout-gaps-browser.test.ts); these tests pin the two branches that broke in review:
// an SVG element has no string className, and a visible element inside <summary> is not folded.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  type FoldElement,
  gapIssues,
  type GapItem,
  inClosedFold,
  isBlockTag,
  MIN_BLOCK_GAP,
  MIN_GAP,
  type PageData,
  type Rect,
  type TagElement,
} from '../../../standards/layout-gaps.ts';

type FakeElement = FoldElement & TagElement;

interface Shape {
  tagName: string;
  /** The parent element, or null for the root. */
  parent?: FakeElement | null;
  matches?: string;
  /** The class attribute; an SVG element has none as a property, only as an attribute. */
  class?: string | null;
}

const element = (shape: Shape): FakeElement => ({
  tagName: shape.tagName,
  parentElement: shape.parent === undefined ? null : shape.parent,
  matches: (selector: string) => shape.matches === selector,
  getAttribute: (name: string) => (name === 'class' ? (shape.class ?? null) : null),
});

/** A parent outside any fold. */
const plainParent = element({ tagName: 'MAIN' });
const closedParent = element({ tagName: 'DETAILS', matches: 'details:not([open])' });
const caption = (parent: FakeElement) =>
  element({ tagName: 'SUMMARY', parent, matches: 'summary:first-of-type' });
const inSummary = element({ tagName: 'A', parent: caption(element({ tagName: 'DETAILS' })) });
const inClosedFoldedCopy = element({ tagName: 'P', parent: closedParent });
const inClosedSummaryLink = element({ tagName: 'A', parent: caption(closedParent) });
const inPageFlow = element({ tagName: 'P', parent: plainParent });

await test('a visible element of the caption of a closed fold is not folded away', () => {
  assert.equal(
    inClosedFold(caption(closedParent)),
    false,
    'the first caption of a closed fold is visible',
  );
  assert.equal(
    inClosedFold(inSummary),
    false,
    'a link inside <summary> is visible and stays measured',
  );
  assert.equal(inClosedFold(inClosedSummaryLink), false);
});

await test('only the content of a closed fold is folded away', () => {
  assert.equal(inClosedFold(inClosedFoldedCopy), true);
  assert.equal(inClosedFold(element({ tagName: 'SUMMARY', parent: closedParent })), true);
  assert.equal(inClosedFold(inPageFlow), false);
  assert.equal(inClosedFold(element({ tagName: 'P' })), false, 'without a parent there is no fold');
});

await test('a nested summary cannot reveal the contents of a closed outer fold', () => {
  const inner = element({ tagName: 'DETAILS', parent: closedParent });
  const summary = caption(inner);
  assert.equal(inClosedFold(summary), true);
  assert.equal(inClosedFold(element({ tagName: 'A', parent: summary })), true);
});

await test('the block tag of an SVG element is read from the class attribute, not className', () => {
  assert.equal(isBlockTag(element({ tagName: 'svg', class: 'card-icon' })), true);
  assert.equal(
    isBlockTag(element({ tagName: 'svg' })),
    false,
    'an SVG without a class still has no card',
  );
  assert.equal(isBlockTag(element({ tagName: 'SECTION' })), true);
  assert.equal(isBlockTag(element({ tagName: 'div', class: 'panel' })), false);
});

const pairAt = (gap: number, blockTag: boolean): PageData => {
  const box = (x: number): Rect => ({ x, y: 0, width: 80, height: 40 });
  const item = (selector: string, rect: Rect): GapItem => ({
    selector,
    rect,
    text: selector,
    blockTag,
    inline: false,
    home: null,
    bar: false,
    exceptions: [],
  });
  const first = box(0);
  return { width: 360, items: [item('#first', first), item('#second', box(first.width + gap))] };
};

await test('ordinary controls and blocks accept exactly their minimum gap', () => {
  assert.equal(MIN_GAP, 8);
  assert.equal(MIN_BLOCK_GAP, 16);
  for (const [block, min] of [
    [false, MIN_GAP],
    [true, MIN_BLOCK_GAP],
  ] as const) {
    assert.deepEqual(gapIssues(pairAt(min, block), []), []);
    assert.deepEqual(gapIssues(pairAt(min - 1, block), []), [
      `[360 px] "#first" ["#first"] and "#second" ["#second"]: ${min - 1} px, min ${min} px`,
    ]);
  }
});

await test('an exception closes a touch of two elements it both names, never an overlap', () => {
  const reason = 'the parts are one control';
  const closed = (gap: number, names: readonly (readonly string[])[]): string[] => {
    const data = pairAt(gap, false);
    const items = data.items.map((item, index) => ({ ...item, exceptions: names[index] ?? [] }));
    return gapIssues({ ...data, items }, [{ selector: '.part', reason }]);
  };
  assert.deepEqual(closed(0, [['.part'], ['.part']]), []);
  assert.match(closed(0, [['.part'], []]).join('\n'), /: 0 px, min 8 px$/u);
  assert.match(closed(-20, [['.part'], ['.part']]).join('\n'), /: overlap 20 px$/u);
});
