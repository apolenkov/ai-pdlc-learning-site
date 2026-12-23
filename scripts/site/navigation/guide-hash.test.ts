import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import {
  hashAnchorId,
  mountLinkedFolds,
} from '../../../docs/pages/sdlc-development/guides/guide-hash.ts';

await test('course-map anchors decode the hash before the DOM lookup', () => {
  assert.equal(hashAnchorId('#step-05'), 'step-05');
  assert.equal(hashAnchorId('#%D1%88%D0%B0%D0%B3-5'), 'шаг-5', 'percent-encoded Cyrillic id');
  assert.equal(hashAnchorId('#'), '', 'an empty hash targets nothing');
  assert.equal(hashAnchorId(''), '', 'a page without a hash targets nothing');
  assert.equal(
    hashAnchorId('#100%'),
    '100%',
    'a malformed escape stays literal instead of throwing',
  );
});

interface Fold {
  open: boolean;
  parentElement: { closest: () => Fold | null };
}

const fold = (outer: Fold | null = null): Fold => ({
  open: false,
  parentElement: { closest: () => outer },
});

/** A link target, or the link itself: the script asks it only for the nearest element around it. */
const element = (nearest: object | null) => {
  const page = {
    scrolled: 0,
    closest: () => nearest,
    querySelector: () => null,
    scrollIntoView: () => {
      page.scrolled += 1;
    },
  };
  return page;
};
type PageElement = ReturnType<typeof element>;

const useGlobals = (t: TestContext, values: Readonly<Record<string, unknown>>): void => {
  for (const [name, value] of Object.entries(values)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() =>
      previous
        ? Object.defineProperty(globalThis, name, previous)
        : Reflect.deleteProperty(globalThis, name),
    );
  }
};

/** Opens the page at `hash` with one target inside two nested folds. */
const openPage = (t: TestContext, hash: string) => {
  useGlobals(t, { location: { hash }, Element: { [Symbol.hasInstance]: () => true } });
  const outer = fold();
  const inner = fold(outer);
  const target = element(inner);
  const clicks: ((event: { target: PageElement }) => void)[] = [];
  const doc = {
    getElementById: (id: string) => (id === 'maturity-levels' ? target : null),
    addEventListener: (_type: string, listener: (event: { target: PageElement }) => void) => {
      clicks.push(listener);
    },
  };
  Reflect.apply(mountLinkedFolds, undefined, [doc]);
  const click = (link: string): void => {
    for (const listener of clicks) listener({ target: element({ hash: link }) });
  };
  return { outer, inner, target, click };
};

await test('a page opened on a link into a closed fold opens every fold around it and scrolls there', (t) => {
  const { outer, inner, target } = openPage(t, '#maturity-levels');
  assert.deepEqual([inner.open, outer.open, target.scrolled], [true, true, 1]);
});

await test('a click on a link opens the closed fold, and an unknown target changes nothing', (t) => {
  const { outer, inner, target, click } = openPage(t, '');
  click('#nowhere');
  assert.deepEqual([inner.open, outer.open, target.scrolled], [false, false, 0]);
  click('#maturity-levels');
  assert.deepEqual([inner.open, outer.open], [true, true]);
});
