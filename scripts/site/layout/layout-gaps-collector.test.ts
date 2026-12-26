// Unit tests for the page-side helpers of standards/layout-gaps.ts. The real collector runs in a
// browser (layout-gaps-browser.test.ts); these tests pin the two branches that broke in review:
// an SVG element has no string className, and a visible element inside <summary> is not folded.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  type FoldElement,
  inClosedFold,
  isBlockTag,
  type TagElement,
} from '../../../standards/layout-gaps.ts';

type FakeElement = FoldElement & TagElement;

interface Shape {
  tagName: string;
  /** The parent element, or null for the root; the collector only asks for its existence. */
  parent?: FakeElement | null;
  /** Selectors this element answers to through closest(selector). */
  onPath?: Record<string, true>;
  /** The class attribute; an SVG element has none as a property, only as an attribute. */
  class?: string | null;
}

const element = (shape: Shape): FakeElement => ({
  tagName: shape.tagName,
  parentElement: shape.parent === undefined ? null : shape.parent,
  closest: (selector: string) => (shape.onPath?.[selector] === true ? {} : null),
  getAttribute: (name: string) => (name === 'class' ? (shape.class ?? null) : null),
});

/** A parent outside any fold: `closest` finds nothing above the element. */
const plainParent = element({ tagName: 'MAIN' });
/** The `<details>` of a closed fold: its own box answers to `details:not([open])`. */
const closedParent = element({ tagName: 'DETAILS', onPath: { 'details:not([open])': true } });

const inSummary = element({ tagName: 'A', parent: plainParent, onPath: { summary: true } });
const inClosedFoldedCopy = element({
  tagName: 'P',
  parent: closedParent,
  onPath: {},
});
const inClosedSummaryLink = element({
  tagName: 'A',
  parent: closedParent,
  onPath: { summary: true, 'details:not([open])': true },
});
const inPageFlow = element({ tagName: 'P', parent: plainParent });

await test('a visible element of the caption of a closed fold is not folded away', () => {
  assert.equal(
    inClosedFold(element({ tagName: 'SUMMARY', parent: closedParent, onPath: { summary: true } })),
    false,
    'closest() includes the element itself, and the caption of a closed fold is visible',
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
  assert.equal(inClosedFold(inPageFlow), false);
  assert.equal(inClosedFold(element({ tagName: 'P' })), false, 'without a parent there is no fold');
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
