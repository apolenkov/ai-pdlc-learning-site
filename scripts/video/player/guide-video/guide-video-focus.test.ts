import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

/** Player styles of the course lessons and the shared light-theme tokens they read. */
const PLAYER_CSS = 'docs/pages/sdlc-development/guides/assets/video/guide-video.css';
const GUIDE_CSS = 'docs/pages/sdlc-development/guides/guide.css';
const TOKENS_CSS = 'docs/pages/sdlc-development/tokens-base.css';

/** Bodies of every rule whose selector list contains `selector`; enough to read the focus rules of the player CSS. */
const ruleBodies = (css: string, selector: string): string[] =>
  [...css.matchAll(/(^|\n)([^{}\n]+)\{([^}]*)\}/gu)].flatMap((match) => {
    const [, , selectors, body] = match;
    assert.ok(
      selectors !== undefined && body !== undefined,
      'every CSS rule match captures its selector list and body',
    );
    return selectors.split(',').some((part) => part.trim() === selector) ? [body] : [];
  });

/** A light-theme colour token of the shared stylesheet; a token change has to answer to the ring checks. */
const tokenColour = (tokens: string, name: string): string => {
  const found = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'iu').exec(tokens);
  assert.ok(found, `--${name} is defined in tokens-base.css`);
  const [, colour] = found;
  assert.ok(colour !== undefined, `--${name} captures its colour`);
  return colour;
};

/** WCAG contrast of two #rrggbb colours; a focus indicator has to keep 3:1 against what it sits on. */
const contrastRatio = (a: string, b: string): number => {
  const luminance = (hex: string): number => {
    const channel = (index: number): number => {
      const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  };
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
};

const isClippingOverflow = /overflow(?:-[xy])?:\s*(?:hidden|clip|auto|scroll)/u;

await test('the film attribution summary keeps a whole focus ring of at least 3:1', async () => {
  const [css, guide, tokens] = await Promise.all([
    readFile(resolve(PLAYER_CSS), 'utf8'),
    readFile(resolve(GUIDE_CSS), 'utf8'),
    readFile(resolve(TOKENS_CSS), 'utf8'),
  ]);
  const summary = '.lesson-video__credit summary';
  assert.ok(
    ruleBodies(css, `${summary}:focus-visible`).some((body) =>
      /outline:\s*3px solid var\(--blue\)/u.test(body),
    ),
    'the keyboard focus ring of the summary is drawn',
  );
  // The ring sits outside the summary, so none of its ancestors may clip that place.
  for (const ancestor of ['.lesson-video__credit', '.lesson-video__stage', '.lesson-video__layout'])
    assert.ok(
      ruleBodies(css, ancestor).every((body) => !isClippingOverflow.test(body)),
      `${ancestor} leaves the ring of the summary unclipped`,
    );
  assert.ok(
    ruleBodies(guide, '.lesson-goal').every((body) => !body.includes('overflow')),
    '.lesson-goal leaves the ring of the summary unclipped',
  );
  const blue = tokenColour(tokens, 'course-blue');
  for (const background of ['course-paper-0', 'course-paper-1'])
    assert.ok(
      contrastRatio(blue, tokenColour(tokens, background)) >= 3,
      `the ring of the summary keeps 3:1 on ${background}`,
    );
});

await test('the chapter buttons keep the focus ring inside the scroll box and at 3:1 on its surfaces', async () => {
  const [css, tokens] = await Promise.all([
    readFile(resolve(PLAYER_CSS), 'utf8'),
    readFile(resolve(TOKENS_CSS), 'utf8'),
  ]);
  // The list scrolls, so a ring drawn outside a row is cut by the scroll box and dimmed by the fade mask.
  assert.ok(
    ruleBodies(css, '.lesson-video__chapters button:focus-visible').some(
      (body) =>
        /outline:\s*3px solid var\(--blue\)/u.test(body) && /outline-offset:\s*-3px/u.test(body),
    ),
    'the ring of a chapter button sits inside the row, where the scroll box cannot cut it',
  );
  assert.ok(
    ruleBodies(css, '.lesson-video__chapters:focus-within').some((body) =>
      /mask-image:\s*none/u.test(body),
    ),
    'the fade mask does not dim the ring while the keyboard is in the list',
  );
  // The scroll box clips at its 11px inner corners, so the first and the last row follow them and the inner ring is not nicked.
  for (const [corner, radii] of [
    ['.lesson-video__chapters li:first-child button', ['top-left', 'top-right']],
    ['.lesson-video__chapters li:last-child button', ['bottom-left', 'bottom-right']],
  ] as const)
    for (const side of radii)
      assert.ok(
        ruleBodies(css, corner).some((body) =>
          new RegExp(`border-${side}-radius:\\s*var\\(--course-radius-sm\\)`, 'u').test(body),
        ),
        `${corner} follows the rounded clip of the list (${side})`,
      );
  const blue = tokenColour(tokens, 'course-blue');
  for (const surface of ['course-paper-1', 'course-green-soft'])
    assert.ok(
      contrastRatio(blue, tokenColour(tokens, surface)) >= 3,
      `the ring of a chapter button keeps 3:1 on ${surface}`,
    );
  assert.ok(
    ruleBodies(css, '.lesson-video__chapters').some((body) =>
      /background:\s*var\(--raised\)/u.test(body),
    ),
    'the rows keep the raised surface the ring contrast is measured on',
  );
});
