import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

const VIDEO = resolve(import.meta.dirname, '../../../../video');

// The film kit draws through these browser globals; the test needs only the callout time check.
const BROWSER_STUBS = `
  const node = () => ({ setAttribute() {}, appendChild() {}, style: {} });
  const window = globalThis;
  const document = { createElement: node };
  const gsap = { set() {} };
  const layout = { S: {}, tl: { fromTo() {}, to() {}, set() {} }, el: node };
`;

const showCallout = (kit: string, at: string, until: string): void => {
  vm.runInNewContext(
    `${BROWSER_STUBS}${kit}
    PageWin.begin(layout, { cam: { Y: 0, s: 1 } })
      .call('note', { to: [0, 0], at: ${at}, until: ${until} });`,
  );
};

for (const film of ['landing-route', 'landing-overview-sections']) {
  const kit = readFileSync(resolve(VIDEO, film, 'film/kit/pagewin.js'), 'utf8');

  await test(`${film}: a callout with a readable time span is shown`, () => {
    assert.doesNotThrow(() => {
      showCallout(kit, '1', '5');
    });
    assert.doesNotThrow(() => {
      showCallout(kit, '1', 'undefined');
    });
  });

  await test(`${film}: a callout with a broken or too short time span is refused`, () => {
    for (const [at, until] of [
      ['NaN', '5'],
      ['1', 'NaN'],
      ['1', 'Infinity'],
      ['1', '1.25'],
    ] as const) {
      assert.throws(
        () => {
          showCallout(kit, at, until);
        },
        /PageWin/u,
        `at ${at}, until ${until}`,
      );
    }
  });
}
